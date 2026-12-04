import { Prisma } from '../generated/prisma/client.ts';
import {
  redondear,
  validarEscala,
  validarNiveles,
  validarNota,
  validarPeriodos,
  type Escala,
  type Nivel,
  type PeriodoPeso,
} from '../calculos.ts';
import type { z } from 'zod';
import type {
  ActividadEdicionSchema,
  ActividadSchema,
  AsignacionSchema,
  ColegioSchema,
  CursoSchema,
  MateriaSchema,
  NivelesSchema,
  NotaSchema,
  ObservacionSchema,
  PeriodosSchema,
} from '../esquemas.ts';
import type { Usuario } from '../permisos.ts';
import { resumir, type Calificaciones } from '../resumen.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { asistenciaColegioTx, asistenciaDeTx } from './asistencia.ts';
import { conUsuario, type Tx } from './db.ts';
import { avisar, familiasDe } from './notificaciones.ts';
import { filtroVisibles } from './repositorio.ts';

/**
 * Lógica académica. Todo corre dentro de conUsuario() (RLS activo con el usuario de la sesión) y,
 * además, cada función verifica la relación del usuario con el objeto (defensa en dos capas).
 */

const num = (d: Prisma.Decimal | number) => Number(d.toString());
export const esDuplicado = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/* ═════════════ Configuración ═════════════ */

export interface Config {
  nombreColegio: string;
  lema: string | null;
  anioLectivo: number;
  prefijoCodigo: string;
  escala: Escala;
  periodos: PeriodoPeso[];
  niveles: Nivel[];
  materias: { id: string; nombre: string; area: string | null; activa: boolean }[];
}

async function configTx(tx: Tx): Promise<Config> {
  const c = await tx.configuracion.findUnique({ where: { id: 1 } });
  if (!c) throw new ErrorUsuario('El colegio aún no está configurado.', 409);
  const periodos = await tx.periodo.findMany({ orderBy: { numero: 'asc' } });
  const niveles = await tx.nivelDesempeno.findMany({ orderBy: { orden: 'asc' } });
  const materias = await tx.materia.findMany({ orderBy: { nombre: 'asc' } });
  return {
    nombreColegio: c.nombreColegio,
    lema: c.lema,
    anioLectivo: c.anioLectivo,
    prefijoCodigo: c.prefijoCodigo,
    escala: { minima: num(c.notaMinima), maxima: num(c.notaMaxima), aprobatoria: num(c.notaAprobatoria), decimales: c.decimales },
    periodos: periodos.map((p) => ({ id: p.id, numero: p.numero, nombre: p.nombre, peso: num(p.peso), cerrado: p.cerrado })),
    niveles: niveles.map((n) => ({ nombre: n.nombre, desde: num(n.desde), hasta: num(n.hasta), orden: n.orden })),
    materias: materias.map((m) => ({ id: m.id, nombre: m.nombre, area: m.area, activa: m.activa })),
  };
}

export const leerConfig = (u: Usuario) => conUsuario(u.id, configTx);

/** Periodo "actual": el primero abierto; si todos están cerrados, el último. */
export const periodoActual = (cfg: Config) => cfg.periodos.find((p) => !p.cerrado) ?? cfg.periodos.at(-1) ?? null;

/* ═════════════ Calificaciones ═════════════ */

async function calificacionesTx(tx: Tx, cfg: Config, estudiantes: { id: string; cursoId: string | null }[]) {
  const cursoIds = [...new Set(estudiantes.map((e) => e.cursoId).filter((x): x is string => !!x))];
  const actividades = await tx.actividad.findMany({
    where: { cursoId: { in: cursoIds } },
    select: { id: true, cursoId: true, materiaId: true, periodoId: true, peso: true },
  });
  const notas = await tx.nota.findMany({
    where: { estudianteId: { in: estudiantes.map((e) => e.id) } },
    select: { actividadId: true, estudianteId: true, valor: true },
  });
  return resumir({
    estudiantes,
    actividades: actividades.map((a) => ({ ...a, peso: num(a.peso) })),
    notas: notas.map((n) => ({ ...n, valor: num(n.valor) })),
    periodos: cfg.periodos,
    materias: cfg.materias,
  });
}

export interface EstudianteBasico {
  id: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  cursoId: string | null;
  curso: string | null;
}

const SEL_ESTUDIANTE = { id: true, codigo: true, nombres: true, apellidos: true, cursoId: true, curso: { select: { nombre: true } } } as const;
const aBasico = (e: { id: string; codigo: string; nombres: string; apellidos: string; cursoId: string | null; curso: { nombre: string } | null }): EstudianteBasico => ({
  id: e.id, codigo: e.codigo, nombres: e.nombres, apellidos: e.apellidos, cursoId: e.cursoId, curso: e.curso?.nombre ?? null,
});

export interface ObservacionVista {
  id: string;
  tipo: 'FELICITACION' | 'SEGUIMIENTO' | 'COMPROMISO';
  texto: string;
  fecha: string;
  autor: string;
  visibleAcudiente: boolean;
  estudiante?: string;
}

export interface Ficha {
  asistencia: Awaited<ReturnType<typeof asistenciaDeTx>> extends Map<string, infer V> ? V : never;
  cfg: Config;
  estudiante: EstudianteBasico;
  calificaciones: Calificaciones;
  observaciones: ObservacionVista[];
  acudientes: { nombre: string; parentesco: string }[];
}

async function fichaTx(tx: Tx, u: Usuario, cfg: Config, id: string): Promise<Ficha | null> {
  const e = await tx.estudiante.findFirst({ where: { id, ...filtroVisibles(u) }, select: SEL_ESTUDIANTE });
  if (!e) return null;
  const calif = await calificacionesTx(tx, cfg, [e]);
  const obs = await tx.observacion.findMany({
    where: { estudianteId: id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, tipo: true, texto: true, createdAt: true, visibleAcudiente: true, autor: { select: { name: true } } },
  });
  const acudientes = await tx.acudienteEstudiante.findMany({
    where: { estudianteId: id },
    select: { parentesco: true, acudiente: { select: { name: true } } },
  });
  const asistencia = (await asistenciaDeTx(tx, [e.id])).get(e.id)!;
  return {
    asistencia,
    cfg,
    estudiante: aBasico(e),
    calificaciones: calif.get(e.id)!,
    observaciones: obs.map((o) => ({ id: o.id, tipo: o.tipo, texto: o.texto, fecha: o.createdAt.toISOString(), autor: o.autor.name, visibleAcudiente: o.visibleAcudiente })),
    acudientes: acudientes.map((a) => ({ nombre: a.acudiente.name, parentesco: a.parentesco })),
  };
}

export const fichaEstudiante = (u: Usuario, id: string) => conUsuario(u.id, async (tx) => fichaTx(tx, u, await configTx(tx), id));

/** Boletines de todo un curso (solo directivo: lo exige la acción y el filtro). */
export const boletinesCurso = (u: Usuario, cursoId: string) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    const curso = await tx.curso.findUnique({ where: { id: cursoId }, select: { id: true, nombre: true } });
    if (!curso) return null;
    const ids = await tx.estudiante.findMany({
      where: { cursoId, activo: true, ...filtroVisibles(u) },
      orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
      select: { id: true },
    });
    const fichas: Ficha[] = [];
    for (const { id } of ids) {
      const f = await fichaTx(tx, u, cfg, id);
      if (f) fichas.push({ ...f, observaciones: f.observaciones.filter((o) => o.visibleAcudiente) });
    }
    return { cfg, curso, fichas };
  }, );

/* ═════════════ Paneles de inicio ═════════════ */

export interface RiesgoItem { estudianteId: string; estudiante: string; curso: string | null; materia: string; nota: number }

export const panelDirectivo = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    const estudiantes = (await tx.estudiante.findMany({ where: { activo: true }, select: SEL_ESTUDIANTE })).map(aBasico);
    const calif = await calificacionesTx(tx, cfg, estudiantes);
    const cursos = await tx.curso.findMany({ where: { anio: cfg.anioLectivo }, orderBy: [{ grado: 'asc' }, { nombre: 'asc' }], select: { id: true, nombre: true } });
    const docentes = await tx.user.count({ where: { rol: 'DOCENTE', activo: true } });
    const ap = cfg.escala.aprobatoria;
    const dec = cfg.escala.decimales;

    const riesgo: RiesgoItem[] = [];
    for (const e of estudiantes) {
      for (const m of calif.get(e.id)?.materias ?? []) {
        if (m.final !== null && redondear(m.final, dec) < ap) {
          riesgo.push({ estudianteId: e.id, estudiante: `${e.nombres} ${e.apellidos}`, curso: e.curso, materia: m.materia, nota: m.final });
        }
      }
    }
    riesgo.sort((a, b) => a.nota - b.nota);

    const promedio = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => x !== null);
      return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
    };
    const asistencia = await asistenciaColegioTx(tx, u);
    const porCurso = cursos.map((c) => {
      const suyos = estudiantes.filter((e) => e.cursoId === c.id);
      return {
        ...c,
        estudiantes: suyos.length,
        asistencia: asistencia.porCurso.get(c.id) ?? null,
        promedio: promedio(suyos.map((e) => calif.get(e.id)?.general ?? null)),
        enRiesgo: new Set(riesgo.filter((r) => suyos.some((e) => e.id === r.estudianteId)).map((r) => r.estudianteId)).size,
      };
    });
    const generales = estudiantes.map((e) => calif.get(e.id)?.general ?? null);
    const distribucion = cfg.niveles.map((n) => ({
      nivel: n.nombre,
      cantidad: generales.filter((g) => g !== null && redondear(g, dec) >= n.desde && redondear(g, dec) <= n.hasta).length,
    }));
    return {
      cfg,
      periodo: periodoActual(cfg),
      asistencia: { general: asistencia.general, ausentesHoy: asistencia.ausentesHoy },
      totales: { estudiantes: estudiantes.length, cursos: cursos.length, docentes, promedio: promedio(generales) },
      porCurso,
      riesgo,
      estudiantesEnRiesgo: new Set(riesgo.map((r) => r.estudianteId)).size,
      distribucion,
    };
  });

export const panelDocente = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    const periodo = periodoActual(cfg);
    const asign = await tx.docenteCurso.findMany({
      where: { docenteId: u.id },
      select: { cursoId: true, materiaId: true, curso: { select: { nombre: true, grado: true } }, materia: { select: { nombre: true } } },
      orderBy: [{ curso: { grado: 'asc' } }, { materia: { nombre: 'asc' } }],
    });
    const estudiantes = (
      await tx.estudiante.findMany({ where: { activo: true, cursoId: { in: [...new Set(asign.map((a) => a.cursoId))] } }, select: SEL_ESTUDIANTE })
    ).map(aBasico);
    const calif = await calificacionesTx(tx, cfg, estudiantes);
    const actividades = periodo
      ? await tx.actividad.groupBy({ by: ['cursoId', 'materiaId'], where: { periodoId: periodo.id }, _count: { _all: true } })
      : [];
    const dec = cfg.escala.decimales;
    return {
      cfg,
      periodo,
      asignaciones: asign.map((a) => {
        const suyos = estudiantes.filter((e) => e.cursoId === a.cursoId);
        const notasPeriodo = suyos
          .map((e) => calif.get(e.id)?.materias.find((m) => m.materiaId === a.materiaId)?.periodos[periodo?.id ?? ''] ?? null)
          .filter((x): x is number => x !== null);
        const finales = suyos.map((e) => calif.get(e.id)?.materias.find((m) => m.materiaId === a.materiaId)?.final ?? null);
        return {
          cursoId: a.cursoId,
          curso: a.curso.nombre,
          materiaId: a.materiaId,
          materia: a.materia.nombre,
          estudiantes: suyos.length,
          promedioPeriodo: notasPeriodo.length ? notasPeriodo.reduce((s, x) => s + x, 0) / notasPeriodo.length : null,
          enRiesgo: finales.filter((f) => f !== null && redondear(f, dec) < cfg.escala.aprobatoria).length,
          actividades: actividades.find((x) => x.cursoId === a.cursoId && x.materiaId === a.materiaId)?._count._all ?? 0,
        };
      }),
    };
  });

export const panelFamilia = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    const estudiantes = (
      await tx.estudiante.findMany({ where: { activo: true, ...filtroVisibles(u) }, select: SEL_ESTUDIANTE, orderBy: { nombres: 'asc' } })
    ).map(aBasico);
    const calif = await calificacionesTx(tx, cfg, estudiantes);
    const asistencia = await asistenciaDeTx(tx, estudiantes.map((e) => e.id));
    const obs = await tx.observacion.findMany({
      where: { estudianteId: { in: estudiantes.map((e) => e.id) } },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { id: true, tipo: true, texto: true, createdAt: true, visibleAcudiente: true, autor: { select: { name: true } }, estudiante: { select: { nombres: true } } },
    });
    return {
      cfg,
      periodo: periodoActual(cfg),
      hijos: estudiantes.map((e) => ({ ...e, calificaciones: calif.get(e.id)!, asistencia: asistencia.get(e.id)! })),
      observaciones: obs.map((o): ObservacionVista => ({
        id: o.id, tipo: o.tipo, texto: o.texto, fecha: o.createdAt.toISOString(), autor: o.autor.name, visibleAcudiente: o.visibleAcudiente, estudiante: o.estudiante.nombres,
      })),
    };
  });

/* ═════════════ Planillas de notas ═════════════ */

/** Planillas a las que el usuario tiene acceso (docente: las suyas; directivo: todas). */
export const listaPlanillas = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const filas = await tx.docenteCurso.findMany({
      where: u.rol === 'DIRECTIVO' ? {} : { docenteId: u.id },
      select: { cursoId: true, materiaId: true, curso: { select: { nombre: true, grado: true } }, materia: { select: { nombre: true } }, docente: { select: { name: true } } },
      orderBy: [{ curso: { grado: 'asc' } }, { curso: { nombre: 'asc' } }, { materia: { nombre: 'asc' } }],
    });
    return filas.map((f) => ({ cursoId: f.cursoId, curso: f.curso.nombre, materiaId: f.materiaId, materia: f.materia.nombre, docente: f.docente.name }));
  });

async function puedeCalificar(tx: Tx, u: Usuario, cursoId: string, materiaId: string): Promise<boolean> {
  if (u.rol === 'DIRECTIVO') return true;
  if (u.rol !== 'DOCENTE') return false;
  return !!(await tx.docenteCurso.findFirst({ where: { docenteId: u.id, cursoId, materiaId }, select: { cursoId: true } }));
}

export const planilla = (u: Usuario, cursoId: string, materiaId: string, periodoId?: string) =>
  conUsuario(u.id, async (tx) => {
    if (!(await puedeCalificar(tx, u, cursoId, materiaId))) return null;
    const cfg = await configTx(tx);
    const curso = await tx.curso.findUnique({ where: { id: cursoId }, select: { id: true, nombre: true } });
    const materia = cfg.materias.find((m) => m.id === materiaId);
    const periodo = (periodoId && cfg.periodos.find((p) => p.id === periodoId)) || periodoActual(cfg);
    if (!curso || !materia || !periodo) return null;
    const estudiantes = await tx.estudiante.findMany({
      where: { cursoId, activo: true },
      orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
      select: { id: true, codigo: true, nombres: true, apellidos: true },
    });
    const actividades = await tx.actividad.findMany({
      where: { cursoId, materiaId, periodoId: periodo.id },
      orderBy: [{ fecha: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, nombre: true, peso: true, fecha: true },
    });
    const notas = await tx.nota.findMany({
      where: { actividadId: { in: actividades.map((a) => a.id) } },
      select: { actividadId: true, estudianteId: true, valor: true },
    });
    return {
      cfg,
      curso,
      materia: { id: materia.id, nombre: materia.nombre },
      periodo,
      estudiantes,
      actividades: actividades.map((a) => ({ id: a.id, nombre: a.nombre, peso: num(a.peso), fecha: a.fecha.toISOString().slice(0, 10) })),
      notas: notas.map((n) => ({ actividadId: n.actividadId, estudianteId: n.estudianteId, valor: num(n.valor) })),
      editable: u.rol === 'DIRECTIVO' || !periodo.cerrado,
    };
  });

async function actividadEditable(tx: Tx, u: Usuario, actividadId: string) {
  const a = await tx.actividad.findUnique({
    where: { id: actividadId },
    select: { id: true, cursoId: true, materiaId: true, periodo: { select: { cerrado: true } } },
  });
  if (!a || !(await puedeCalificar(tx, u, a.cursoId, a.materiaId))) throw new ErrorUsuario('Actividad no encontrada.', 404);
  if (a.periodo.cerrado && u.rol !== 'DIRECTIVO') throw new ErrorUsuario('El periodo está cerrado. Pide a la coordinación que lo abra.', 409);
  return a;
}

export const guardarNota = (u: Usuario, d: z.infer<typeof NotaSchema>) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    const a = await actividadEditable(tx, u, d.actividadId);
    const e = await tx.estudiante.findFirst({ where: { id: d.estudianteId, cursoId: a.cursoId }, select: { id: true } });
    if (!e) throw new ErrorUsuario('El estudiante no pertenece a este curso.', 404);
    const clave = { actividadId_estudianteId: { actividadId: a.id, estudianteId: e.id } };
    if (d.valor === null) {
      await tx.nota.deleteMany({ where: { actividadId: a.id, estudianteId: e.id } });
      return { valor: null };
    }
    const error = validarNota(d.valor, cfg.escala);
    if (error) throw new ErrorUsuario(error);
    const previa = await tx.nota.findUnique({ where: clave, select: { valor: true } });
    await tx.nota.upsert({ where: clave, create: { actividadId: a.id, estudianteId: e.id, valor: d.valor }, update: { valor: d.valor } });
    // Aviso a la familia solo cuando la nota queda por debajo de la aprobatoria y cambió.
    const baja = redondear(d.valor, cfg.escala.decimales) < cfg.escala.aprobatoria;
    if (baja && (previa === null || num(previa.valor) !== d.valor)) {
      const info = await tx.actividad.findUnique({ where: { id: a.id }, select: { nombre: true, materia: { select: { nombre: true } } } });
      const est = await tx.estudiante.findUnique({ where: { id: e.id }, select: { nombres: true } });
      const familias = await familiasDe(tx, [e.id]);
      await avisar(tx, familias.get(e.id) ?? [], {
        tipo: 'NOTA',
        titulo: `${est?.nombres ?? 'Tu estudiante'} necesita refuerzo en ${info?.materia.nombre ?? 'una materia'}`,
        cuerpo: `${info?.nombre ?? 'Actividad'}: ${d.valor.toFixed(cfg.escala.decimales)} (aprueba con ${cfg.escala.aprobatoria.toFixed(cfg.escala.decimales)}).`,
        enlace: `/estudiantes/${e.id}`,
      });
    }
    return { valor: d.valor };
  });

export const crearActividad = (u: Usuario, d: z.infer<typeof ActividadSchema>) =>
  conUsuario(u.id, async (tx) => {
    if (!(await puedeCalificar(tx, u, d.cursoId, d.materiaId))) throw new ErrorUsuario('No dictas esta materia en este curso.', 404);
    const p = await tx.periodo.findUnique({ where: { id: d.periodoId }, select: { cerrado: true } });
    if (!p) throw new ErrorUsuario('Periodo no encontrado.', 404);
    if (p.cerrado && u.rol !== 'DIRECTIVO') throw new ErrorUsuario('El periodo está cerrado.', 409);
    const a = await tx.actividad.create({
      data: { cursoId: d.cursoId, materiaId: d.materiaId, periodoId: d.periodoId, nombre: d.nombre, peso: d.peso, fecha: new Date(d.fecha) },
      select: { id: true },
    });
    return a;
  });

export const editarActividad = (u: Usuario, d: z.infer<typeof ActividadEdicionSchema>) =>
  conUsuario(u.id, async (tx) => {
    await actividadEditable(tx, u, d.id);
    await tx.actividad.update({ where: { id: d.id }, data: { nombre: d.nombre, peso: d.peso } });
    return { id: d.id };
  });

export const borrarActividad = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    await actividadEditable(tx, u, id);
    await tx.actividad.delete({ where: { id } });
    return { id };
  });

export const crearObservacion = (u: Usuario, d: z.infer<typeof ObservacionSchema>) =>
  conUsuario(u.id, async (tx) => {
    const e = await tx.estudiante.findFirst({ where: { id: d.estudianteId, ...filtroVisibles(u) }, select: { id: true } });
    if (!e) throw new ErrorUsuario('Estudiante no encontrado.', 404);
    const o = await tx.observacion.create({
      data: { estudianteId: e.id, autorId: u.id, tipo: d.tipo, texto: d.texto, visibleAcudiente: d.visibleAcudiente },
      select: { id: true },
    });
    if (d.visibleAcudiente) {
      const est = await tx.estudiante.findUnique({ where: { id: e.id }, select: { nombres: true } });
      const tipo = { FELICITACION: 'Felicitación', SEGUIMIENTO: 'Seguimiento', COMPROMISO: 'Compromiso' }[d.tipo];
      await avisar(tx, (await familiasDe(tx, [e.id])).get(e.id) ?? [], {
        tipo: 'OBSERVACION',
        titulo: `${tipo} para ${est?.nombres ?? 'tu estudiante'}`,
        cuerpo: d.texto,
        enlace: `/estudiantes/${e.id}`,
      });
    }
    return o;
  });

/* ═════════════ Administración (solo directivo; lo exige la acción y el RLS) ═════════════ */

export const datosConfiguracion = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    const cursos = await tx.curso.findMany({
      where: { anio: cfg.anioLectivo },
      orderBy: [{ grado: 'asc' }, { nombre: 'asc' }],
      select: { id: true, nombre: true, grado: true, _count: { select: { estudiantes: true } } },
    });
    const docentes = await tx.user.findMany({ where: { rol: 'DOCENTE', activo: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } });
    const asignaciones = await tx.docenteCurso.findMany({
      select: { docenteId: true, cursoId: true, materiaId: true, docente: { select: { name: true } }, curso: { select: { nombre: true, grado: true } }, materia: { select: { nombre: true } } },
      orderBy: [{ curso: { grado: 'asc' } }, { materia: { nombre: 'asc' } }],
    });
    return {
      cfg,
      cursos: cursos.map((c) => ({ id: c.id, nombre: c.nombre, grado: c.grado, estudiantes: c._count.estudiantes })),
      docentes: docentes.map((d) => ({ id: d.id, nombre: d.name })),
      asignaciones: asignaciones.map((a) => ({ docenteId: a.docenteId, docente: a.docente.name, cursoId: a.cursoId, curso: a.curso.nombre, materiaId: a.materiaId, materia: a.materia.nombre })),
    };
  });

export const guardarColegio = (u: Usuario, d: z.infer<typeof ColegioSchema>) =>
  conUsuario(u.id, async (tx) => {
    const escala: Escala = { minima: d.notaMinima, maxima: d.notaMaxima, aprobatoria: d.notaAprobatoria, decimales: d.decimales };
    const errores = validarEscala(escala);
    if (errores.length) throw new ErrorUsuario(errores.join(' '));
    const fuera = await tx.nota.count({ where: { OR: [{ valor: { lt: d.notaMinima } }, { valor: { gt: d.notaMaxima } }] } });
    if (fuera > 0) throw new ErrorUsuario(`Hay ${fuera} notas fuera de la nueva escala. Corrígelas antes de cambiarla.`, 409);
    await tx.configuracion.update({
      where: { id: 1 },
      data: {
        nombreColegio: d.nombreColegio, lema: d.lema || null, anioLectivo: d.anioLectivo,
        notaMinima: d.notaMinima, notaMaxima: d.notaMaxima, notaAprobatoria: d.notaAprobatoria, decimales: d.decimales, prefijoCodigo: d.prefijoCodigo,
      },
    });
    return { ok: true };
  });

export const guardarPeriodos = (u: Usuario, d: z.infer<typeof PeriodosSchema>) =>
  conUsuario(u.id, async (tx) => {
    const errores = validarPeriodos(d.periodos);
    if (errores.length) throw new ErrorUsuario(errores.join(' '));
    const actuales = await tx.periodo.findMany({ select: { id: true, numero: true, _count: { select: { actividades: true } } } });
    const nuevos = new Set(d.periodos.map((p) => p.numero));
    for (const p of actuales.filter((x) => !nuevos.has(x.numero))) {
      if (p._count.actividades > 0) throw new ErrorUsuario(`El periodo ${p.numero} ya tiene actividades y notas; no se puede quitar.`, 409);
      await tx.periodo.delete({ where: { id: p.id } });
    }
    for (const p of d.periodos) {
      await tx.periodo.upsert({ where: { numero: p.numero }, create: { numero: p.numero, nombre: p.nombre, peso: p.peso }, update: { nombre: p.nombre, peso: p.peso } });
    }
    return { ok: true };
  });

export const cambiarCierrePeriodo = (u: Usuario, id: string, cerrado: boolean) =>
  conUsuario(u.id, async (tx) => {
    const p = await tx.periodo.findUnique({ where: { id }, select: { nombre: true, cerrado: true } });
    if (!p) throw new ErrorUsuario('Periodo no encontrado.', 404);
    await tx.periodo.update({ where: { id }, data: { cerrado } });
    if (cerrado && !p.cerrado) {
      // Al cerrar el periodo, los boletines quedan listos: aviso a todas las familias.
      const estudiantes = (await tx.estudiante.findMany({ where: { activo: true }, select: { id: true } })).map((e) => e.id);
      const familias = await familiasDe(tx, estudiantes);
      await avisar(tx, [...familias.values()].flat(), {
        tipo: 'BOLETIN',
        titulo: `Boletín del ${p.nombre.toLowerCase()} disponible`,
        cuerpo: 'Ya puedes consultar e imprimir el boletín.',
        enlace: '/boletines',
      });
    }
    return { cerrado };
  });

export const guardarNiveles = (u: Usuario, d: z.infer<typeof NivelesSchema>) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    const niveles = [...d.niveles].sort((a, b) => a.desde - b.desde).map((n, i) => ({ ...n, orden: i + 1 }));
    const errores = validarNiveles(niveles, cfg.escala);
    if (errores.length) throw new ErrorUsuario(errores.join(' '));
    if (new Set(niveles.map((n) => n.nombre.toLowerCase())).size !== niveles.length) throw new ErrorUsuario('Hay niveles con el mismo nombre.');
    await tx.nivelDesempeno.deleteMany({});
    await tx.nivelDesempeno.createMany({ data: niveles });
    return { ok: true };
  });

export const crearMateria = (u: Usuario, d: z.infer<typeof MateriaSchema>) =>
  conUsuario(u.id, async (tx) => {
    try {
      return await tx.materia.create({ data: { nombre: d.nombre, area: d.area || null }, select: { id: true } });
    } catch (e) {
      if (esDuplicado(e)) throw new ErrorUsuario('Ya existe una materia con ese nombre.', 409);
      throw e;
    }
  });

export const cambiarMateriaActiva = (u: Usuario, id: string, activa: boolean) =>
  conUsuario(u.id, async (tx) => {
    const r = await tx.materia.updateMany({ where: { id }, data: { activa } });
    if (r.count === 0) throw new ErrorUsuario('Materia no encontrada.', 404);
    return { activa };
  });

export const crearCurso = (u: Usuario, d: z.infer<typeof CursoSchema>) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await configTx(tx);
    try {
      return await tx.curso.create({ data: { nombre: d.nombre, grado: d.grado, anio: cfg.anioLectivo }, select: { id: true } });
    } catch (e) {
      if (esDuplicado(e)) throw new ErrorUsuario('Ya existe un curso con ese nombre este año.', 409);
      throw e;
    }
  });

export const asignarDocente = (u: Usuario, d: z.infer<typeof AsignacionSchema>) =>
  conUsuario(u.id, async (tx) => {
    const docente = await tx.user.findFirst({ where: { id: d.docenteId, rol: 'DOCENTE', activo: true }, select: { id: true } });
    if (!docente) throw new ErrorUsuario('Docente no encontrado.', 404);
    try {
      await tx.docenteCurso.create({ data: d });
    } catch (e) {
      if (esDuplicado(e)) throw new ErrorUsuario('Esa asignación ya existe.', 409);
      throw e;
    }
    return { ok: true };
  });

export const quitarAsignacion = (u: Usuario, d: z.infer<typeof AsignacionSchema>) =>
  conUsuario(u.id, async (tx) => {
    const r = await tx.docenteCurso.deleteMany({ where: d });
    if (r.count === 0) throw new ErrorUsuario('Asignación no encontrada.', 404);
    return { ok: true };
  });
