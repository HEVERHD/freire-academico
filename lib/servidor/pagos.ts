import type { z } from 'zod';
import { hoyBogota } from '../asistencia.ts';
import type { GenerarCobrosSchema, PagoSchema, ReglasPagoSchema, TarifasSchema } from '../esquemas.ts';
import {
  conDescuentoHermanos,
  estadoCobro,
  fechaLimite,
  MESES,
  mesesCobrables,
  pesos,
  totalDelDia,
  validarReglas,
  type CobroCalculo,
  type EstadoCobro,
  type ReglasPago,
} from '../pagos.ts';
import type { Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { conUsuario, type Tx } from './db.ts';
import { avisar, familiasDe } from './notificaciones.ts';
import { filtroVisibles } from './repositorio.ts';

/**
 * Mensualidades y matrícula. RLS: solo el directivo y el acudiente del estudiante ven cobros y pagos;
 * solo el directivo genera cobros, registra y anula pagos. La mora NO bloquea boletines ni el acceso.
 */

const num = (d: { toString(): string } | number) => Number(d.toString());
const iso = (d: Date) => d.toISOString().slice(0, 10);

async function reglasTx(tx: Tx): Promise<ReglasPago | null> {
  const r = await tx.configPagos.findUnique({ where: { id: 1 } });
  if (!r) return null;
  return {
    diaLimite: r.diaLimite, mesInicio: r.mesInicio, mesFin: r.mesFin, mensualidad: r.mensualidad, matricula: r.matricula,
    mesMatricula: r.mesMatricula, recargoTipo: r.recargoTipo, recargoValor: num(r.recargoValor), descuentoHermanos: num(r.descuentoHermanos),
    descuentoProntoPago: num(r.descuentoProntoPago), diaProntoPago: r.diaProntoPago, diasRecordatorio: r.diasRecordatorio,
  };
}

const aCalculo = (c: { concepto: 'MATRICULA' | 'MENSUALIDAD'; valorBase: number; descuento: number; fechaLimite: Date }): CobroCalculo => ({
  concepto: c.concepto, valorBase: c.valorBase, descuento: c.descuento, fechaLimite: iso(c.fechaLimite),
});

const SEL_COBRO = {
  id: true, estudianteId: true, concepto: true, anio: true, mes: true, descripcion: true, valorBase: true, descuento: true,
  motivoDescuento: true, fechaLimite: true,
  pagos: { select: { id: true, recibo: true, fecha: true, valor: true, medio: true, anulado: true }, orderBy: { fecha: 'asc' as const } },
} as const;

type CobroDb = { id: string; estudianteId: string; concepto: 'MATRICULA' | 'MENSUALIDAD'; anio: number; mes: number; descripcion: string; valorBase: number; descuento: number; motivoDescuento: string | null; fechaLimite: Date; pagos: { id: string; recibo: number; fecha: Date; valor: number; medio: string; anulado: boolean }[] };

export interface CobroVista {
  id: string;
  descripcion: string;
  concepto: 'MATRICULA' | 'MENSUALIDAD';
  mes: number;
  fechaLimite: string;
  estado: EstadoCobro;
  pagado: number;
  saldo: number;
  detalle: ReturnType<typeof totalDelDia>;
  motivoDescuento: string | null;
  pagos: { id: string; recibo: number; fecha: string; valor: number; medio: string; anulado: boolean }[];
}

function vista(c: CobroDb, r: ReglasPago, hoy: string): CobroVista {
  const e = estadoCobro(aCalculo(c), c.pagos.map((p) => ({ fecha: iso(p.fecha), valor: p.valor, anulado: p.anulado })), r, hoy);
  return {
    id: c.id, descripcion: c.descripcion, concepto: c.concepto, mes: c.mes, fechaLimite: iso(c.fechaLimite),
    estado: e.estado, pagado: e.pagado, saldo: e.saldo, detalle: e.detalle, motivoDescuento: c.motivoDescuento,
    pagos: c.pagos.map((p) => ({ ...p, fecha: iso(p.fecha) })),
  };
}

/* ═════════════ Configuración ═════════════ */

export const leerReglasPago = (u: Usuario) =>
  conUsuario(u.id, async (tx) => ({
    reglas: await reglasTx(tx),
    tarifas: await tx.tarifaGrado.findMany({ orderBy: { grado: 'asc' } }),
    grados: [...new Set((await tx.curso.findMany({ select: { grado: true } })).map((c) => c.grado))].sort((a, b) => a - b),
  }));

export const guardarReglasPago = (u: Usuario, d: z.infer<typeof ReglasPagoSchema>) =>
  conUsuario(u.id, async (tx) => {
    const errores = validarReglas(d);
    if (errores.length) throw new ErrorUsuario(errores.join(' '));
    await tx.configPagos.upsert({ where: { id: 1 }, create: { id: 1, ...d }, update: d });
    return { ok: true };
  });

export const guardarTarifas = (u: Usuario, d: z.infer<typeof TarifasSchema>) =>
  conUsuario(u.id, async (tx) => {
    if (new Set(d.tarifas.map((t) => t.grado)).size !== d.tarifas.length) throw new ErrorUsuario('Hay grados repetidos.');
    await tx.tarifaGrado.deleteMany({});
    if (d.tarifas.length) await tx.tarifaGrado.createMany({ data: d.tarifas });
    return { ok: true };
  });

/* ═════════════ Generar cobros ═════════════ */

/** Crea los cobros del año (matrícula + mensualidades) que falten. Idempotente: no toca los existentes. */
export const generarCobros = (u: Usuario, d: z.infer<typeof GenerarCobrosSchema>) =>
  conUsuario(u.id, async (tx) => {
    const r = await reglasTx(tx);
    if (!r) throw new ErrorUsuario('Primero configura los pagos (Configuración → Pagos).', 409);
    const tarifas = new Map((await tx.tarifaGrado.findMany()).map((t) => [t.grado, t]));
    const estudiantes = await tx.estudiante.findMany({
      where: { activo: true, cursoId: { not: null } },
      select: { id: true, codigo: true, curso: { select: { grado: true } } },
    });
    const vinculos = await tx.acudienteEstudiante.findMany({ select: { acudienteId: true, estudianteId: true, estudiante: { select: { codigo: true } } } });
    const hermanos = r.descuentoHermanos > 0 ? conDescuentoHermanos(vinculos.map((v) => ({ acudienteId: v.acudienteId, estudianteId: v.estudianteId, codigo: v.estudiante.codigo }))) : new Set<string>();
    const datos = [];
    for (const e of estudiantes) {
      const t = tarifas.get(e.curso!.grado);
      const mensualidad = t?.mensualidad ?? r.mensualidad;
      const matricula = t?.matricula ?? r.matricula;
      if (matricula > 0) {
        datos.push({ estudianteId: e.id, concepto: 'MATRICULA' as const, anio: d.anio, mes: 0, descripcion: `Matrícula ${d.anio}`, valorBase: matricula, descuento: 0, fechaLimite: new Date(fechaLimite(d.anio, r.mesMatricula, r.diaLimite)) });
      }
      for (const mes of mesesCobrables(r)) {
        const descuento = hermanos.has(e.id) ? Math.round((mensualidad * r.descuentoHermanos) / 100) : 0;
        datos.push({
          estudianteId: e.id, concepto: 'MENSUALIDAD' as const, anio: d.anio, mes,
          descripcion: `Mensualidad ${MESES[mes - 1]} ${d.anio}`, valorBase: mensualidad, descuento,
          motivoDescuento: descuento ? `Hermanos ${r.descuentoHermanos} %` : null,
          fechaLimite: new Date(fechaLimite(d.anio, mes, r.diaLimite)),
        });
      }
    }
    const res = await tx.cobro.createMany({ data: datos, skipDuplicates: true });
    return { creados: res.count };
  });

/* ═════════════ Cartera (directivo) ═════════════ */

export const cartera = (u: Usuario, anio: number, mes: number) =>
  conUsuario(u.id, async (tx) => {
    const r = await reglasTx(tx);
    const hoy = hoyBogota();
    const estudiantes = await tx.estudiante.findMany({
      where: { activo: true },
      orderBy: [{ curso: { grado: 'asc' } }, { apellidos: 'asc' }],
      select: { id: true, codigo: true, nombres: true, apellidos: true, curso: { select: { nombre: true } }, acudientes: { select: { acudiente: { select: { name: true } } } } },
    });
    if (!r) return { reglas: null, hoy, filas: [], resumen: null, anio, mes };
    const delMes = (await tx.cobro.findMany({ where: { anio, mes }, select: SEL_COBRO })) as CobroDb[];
    const delAnio = (await tx.cobro.findMany({ where: { anio }, select: SEL_COBRO })) as CobroDb[];
    const vistasAnio = delAnio.map((c) => ({ c, v: vista(c, r, hoy) }));
    const filas = estudiantes.map((e) => {
      const c = delMes.find((x) => x.estudianteId === e.id);
      const deudaAnio = vistasAnio.filter((x) => x.c.estudianteId === e.id && x.v.estado === 'VENCIDO').reduce((s, x) => s + x.v.saldo, 0);
      return {
        estudianteId: e.id, codigo: e.codigo, nombre: `${e.apellidos}, ${e.nombres}`, curso: e.curso?.nombre ?? '—',
        acudiente: e.acudientes.map((a) => a.acudiente.name).join(', ') || '—',
        cobro: c ? vista(c, r, hoy) : null,
        deudaAnio,
      };
    });
    const conCobro = filas.filter((f) => f.cobro);
    const recaudadoMes = conCobro.reduce((s, f) => s + f.cobro!.pagado, 0);
    const porCobrarMes = conCobro.reduce((s, f) => s + f.cobro!.saldo, 0);
    const alDia = conCobro.filter((f) => f.cobro!.estado === 'PAGADO').length;
    const vencidoAnio = vistasAnio.filter((x) => x.v.estado === 'VENCIDO').reduce((s, x) => s + x.v.saldo, 0);
    const recaudadoAnio = vistasAnio.reduce((s, x) => s + x.v.pagado, 0);
    return {
      reglas: r, hoy, anio, mes, filas,
      resumen: { recaudadoMes, porCobrarMes, alDia, total: conCobro.length, vencidoAnio, recaudadoAnio, cobrosGenerados: delAnio.length },
    };
  });

/* ═════════════ Estado de cuenta (acudiente) ═════════════ */

export const estadoDeCuenta = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const r = await reglasTx(tx);
    const hoy = hoyBogota();
    const hijos = await tx.estudiante.findMany({
      where: { activo: true, ...filtroVisibles(u) },
      orderBy: { nombres: 'asc' },
      select: { id: true, nombres: true, apellidos: true, codigo: true, curso: { select: { nombre: true } } },
    });
    if (!r) return { reglas: null, hoy, hijos: [] };
    const cobros = (await tx.cobro.findMany({
      where: { estudianteId: { in: hijos.map((h) => h.id) } },
      orderBy: [{ anio: 'desc' }, { mes: 'asc' }],
      select: SEL_COBRO,
    })) as CobroDb[];
    return {
      reglas: r,
      hoy,
      hijos: hijos.map((h) => {
        const suyos = cobros.filter((c) => c.estudianteId === h.id).map((c) => vista(c, r, hoy));
        const pendientes = suyos.filter((c) => c.estado !== 'PAGADO');
        const proximo = pendientes.filter((c) => c.fechaLimite >= hoy).sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite))[0] ?? null;
        return {
          id: h.id, nombre: `${h.nombres} ${h.apellidos}`, curso: h.curso?.nombre ?? null, codigo: h.codigo,
          cobros: suyos,
          vencido: suyos.filter((c) => c.estado === 'VENCIDO').reduce((s, c) => s + c.saldo, 0),
          proximo,
        };
      }),
    };
  });

/** Resumen corto para el inicio del acudiente. */
export const resumenPagosFamilia = async (u: Usuario) => {
  const d = await estadoDeCuenta(u);
  if (!d.reglas) return null;
  const vencido = d.hijos.reduce((s, h) => s + h.vencido, 0);
  const proximo = d.hijos.map((h) => h.proximo).filter((x): x is CobroVista => !!x).sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite))[0] ?? null;
  return { vencido, proximo };
};

/* ═════════════ Registrar y anular pagos (directivo) ═════════════ */

export const registrarPago = (u: Usuario, d: z.infer<typeof PagoSchema>) =>
  conUsuario(u.id, async (tx) => {
    if (d.fecha > hoyBogota()) throw new ErrorUsuario('La fecha del pago no puede ser futura.');
    const r = await reglasTx(tx);
    if (!r) throw new ErrorUsuario('Primero configura los pagos.', 409);
    const c = (await tx.cobro.findUnique({ where: { id: d.cobroId }, select: { ...SEL_COBRO, estudiante: { select: { nombres: true } } } })) as (CobroDb & { estudiante: { nombres: string } }) | null;
    if (!c) throw new ErrorUsuario('Cobro no encontrado.', 404);
    const antes = vista(c, r, d.fecha);
    if (antes.estado === 'PAGADO') throw new ErrorUsuario('Ese cobro ya está pagado.', 409);
    const total = totalDelDia(aCalculo(c), r, d.fecha).total;
    if (d.valor > antes.saldo) throw new ErrorUsuario(`El valor supera lo que se debe ese día (${pesos(antes.saldo)}).`);
    const p = await tx.pago.create({
      data: { cobroId: c.id, fecha: new Date(d.fecha), valor: d.valor, totalDelDia: total, medio: d.medio, referencia: d.referencia || null, registradoPor: u.id },
      select: { id: true, recibo: true },
    });
    const familias = await familiasDe(tx, [c.estudianteId]);
    await avisar(tx, familias.get(c.estudianteId) ?? [], {
      tipo: 'PAGO',
      titulo: `Pago recibido · ${c.descripcion}`,
      cuerpo: `${c.estudiante.nombres}: ${pesos(d.valor)} · Recibo N.º ${p.recibo}.`,
      enlace: `/recibo/${p.id}`,
    });
    return p;
  });

export const anularPago = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    const r = await tx.pago.updateMany({ where: { id, anulado: false }, data: { anulado: true } });
    if (r.count === 0) throw new ErrorUsuario('Pago no encontrado o ya anulado.', 404);
    // La familia ya recibió "Pago recibido": se le avisa que ese recibo quedó anulado, para que no haya confusión.
    const p = await tx.pago.findUnique({ where: { id }, select: { recibo: true, cobro: { select: { estudianteId: true, descripcion: true, estudiante: { select: { nombres: true } } } } } });
    if (p) {
      const familias = await familiasDe(tx, [p.cobro.estudianteId]);
      await avisar(tx, familias.get(p.cobro.estudianteId) ?? [], {
        tipo: 'PAGO',
        titulo: `Recibo anulado · ${p.cobro.descripcion}`,
        cuerpo: `${p.cobro.estudiante.nombres}: el recibo N.º ${p.recibo} se anuló (registrado por error). Tu estado de cuenta ya está actualizado.`,
        enlace: '/pagos',
      });
    }
    return { ok: true };
  });

/* ═════════════ Tablero del año (directivo) ═════════════ */

/** Una fila por estudiante y una casilla por cobro del año (0 = matrícula, 1–12 = mensualidades). */
export const tableroAnio = (u: Usuario, anio: number) =>
  conUsuario(u.id, async (tx) => {
    const r = await reglasTx(tx);
    const hoy = hoyBogota();
    if (!r) return { reglas: null, hoy, anio, meses: [] as number[], filas: [] };
    const estudiantes = await tx.estudiante.findMany({
      where: { activo: true },
      orderBy: [{ curso: { grado: 'asc' } }, { apellidos: 'asc' }],
      select: { id: true, codigo: true, nombres: true, apellidos: true, curso: { select: { nombre: true } }, acudientes: { select: { acudiente: { select: { name: true } } } } },
    });
    const cobros = (await tx.cobro.findMany({ where: { anio }, select: SEL_COBRO })) as CobroDb[];
    const porEstudiante = Map.groupBy(cobros, (c) => c.estudianteId);
    const meses = [...new Set([0, ...mesesCobrables(r), ...cobros.map((c) => c.mes)])].sort((a, b) => a - b);
    const filas = estudiantes.map((e) => {
      const suyos = (porEstudiante.get(e.id) ?? []).map((c) => vista(c, r, hoy));
      return {
        estudianteId: e.id, codigo: e.codigo, nombre: `${e.apellidos}, ${e.nombres}`, curso: e.curso?.nombre ?? '—',
        acudiente: e.acudientes.map((a) => a.acudiente.name).join(', ') || '—',
        cobros: suyos,
        vencido: suyos.filter((c) => c.estado === 'VENCIDO').reduce((s, c) => s + c.saldo, 0),
      };
    });
    return { reglas: r, hoy, anio, meses, filas };
  });

/* ═════════════ Recordatorios ═════════════ */

/** Avisa a las familias con cobros vencidos o que vencen en los próximos días (según la configuración). */
export const enviarRecordatorios = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const r = await reglasTx(tx);
    if (!r) throw new ErrorUsuario('Primero configura los pagos.', 409);
    const hoy = hoyBogota();
    const hasta = new Date(`${hoy}T00:00:00Z`);
    hasta.setUTCDate(hasta.getUTCDate() + r.diasRecordatorio);
    const cobros = (await tx.cobro.findMany({ where: { fechaLimite: { lte: hasta } }, select: { ...SEL_COBRO, estudiante: { select: { nombres: true } } } })) as (CobroDb & { estudiante: { nombres: string } })[];
    const pendientes = cobros.map((c) => ({ c, v: vista(c, r, hoy) })).filter((x) => x.v.estado !== 'PAGADO' && x.v.saldo > 0);
    const familias = await familiasDe(tx, [...new Set(pendientes.map((x) => x.c.estudianteId))]);
    let avisos = 0;
    for (const { c, v } of pendientes) {
      const vencido = v.estado === 'VENCIDO';
      avisos += await avisar(tx, familias.get(c.estudianteId) ?? [], {
        tipo: 'PAGO',
        titulo: vencido ? `Pago vencido · ${c.descripcion}` : `Recordatorio de pago · ${c.descripcion}`,
        cuerpo: vencido
          ? `${c.estudiante.nombres}: saldo ${pesos(v.saldo)} (venció el ${new Date(`${v.fechaLimite}T12:00:00Z`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}).`
          : `${c.estudiante.nombres}: ${pesos(v.saldo)} hasta el ${new Date(`${v.fechaLimite}T12:00:00Z`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}.`,
        enlace: '/pagos',
      });
    }
    return { cobros: pendientes.length, avisos };
  });

/* ═════════════ Recibo ═════════════ */

export const reciboDePago = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    const r = await reglasTx(tx);
    const p = await tx.pago.findUnique({
      where: { id },
      select: {
        id: true, recibo: true, fecha: true, valor: true, totalDelDia: true, medio: true, referencia: true, anulado: true, createdAt: true,
        cobro: { select: { ...SEL_COBRO, estudiante: { select: { nombres: true, apellidos: true, codigo: true, curso: { select: { nombre: true } } } } } },
      },
    });
    if (!p || !r) return null;
    const cfg = await tx.configuracion.findUnique({ where: { id: 1 }, select: { nombreColegio: true, lema: true } });
    const estado = vista(p.cobro as unknown as CobroDb, r, hoyBogota());
    return { pago: { ...p, fecha: iso(p.fecha) }, colegio: cfg, estado };
  });
