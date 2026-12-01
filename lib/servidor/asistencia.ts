import type { z } from 'zod';
import { hoyBogota, resumirAsistencia, type EstadoAsistencia, type ResumenAsistencia } from '../asistencia.ts';
import type { AsistenciaSchema } from '../esquemas.ts';
import type { Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { conUsuario, type Tx } from './db.ts';
import { avisar, familiasDe } from './notificaciones.ts';
import { filtroVisibles } from './repositorio.ts';

/** Asistencia diaria. RLS: solo estudiantes visibles; solo directivo/docente escriben; sin fechas futuras. */

const fechaDb = (iso: string) => new Date(`${iso}T00:00:00Z`);
const aIso = (d: Date) => d.toISOString().slice(0, 10);

async function puedeTomarLista(tx: Tx, u: Usuario, cursoId: string) {
  if (u.rol === 'DIRECTIVO') return true;
  if (u.rol !== 'DOCENTE') return false;
  return !!(await tx.docenteCurso.findFirst({ where: { docenteId: u.id, cursoId }, select: { cursoId: true } }));
}

/** Cursos en los que el usuario puede tomar lista. */
export const cursosAsistencia = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await tx.configuracion.findUnique({ where: { id: 1 }, select: { anioLectivo: true } });
    const where = u.rol === 'DIRECTIVO' ? { anio: cfg?.anioLectivo } : { anio: cfg?.anioLectivo, docentes: { some: { docenteId: u.id } } };
    const cursos = await tx.curso.findMany({ where, orderBy: [{ grado: 'asc' }, { nombre: 'asc' }], select: { id: true, nombre: true, _count: { select: { estudiantes: true } } } });
    const hoy = fechaDb(hoyBogota());
    const tomadas = await tx.asistencia.groupBy({ by: ['estudianteId'], where: { fecha: hoy, estudiante: { cursoId: { in: cursos.map((c) => c.id) } } } });
    const conLista = new Set(
      (await tx.estudiante.findMany({ where: { id: { in: tomadas.map((t) => t.estudianteId) } }, select: { cursoId: true } })).map((e) => e.cursoId),
    );
    return cursos.map((c) => ({ id: c.id, nombre: c.nombre, estudiantes: c._count.estudiantes, tomadaHoy: conLista.has(c.id) }));
  });

/** Lista de un curso para una fecha, con lo ya registrado y el % de asistencia del mes de cada estudiante. */
export const listaAsistencia = (u: Usuario, cursoId: string, fecha: string) =>
  conUsuario(u.id, async (tx) => {
    if (!(await puedeTomarLista(tx, u, cursoId))) return null;
    const curso = await tx.curso.findUnique({ where: { id: cursoId }, select: { id: true, nombre: true } });
    if (!curso) return null;
    const estudiantes = await tx.estudiante.findMany({
      where: { cursoId, activo: true },
      orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
      select: { id: true, nombres: true, apellidos: true, codigo: true },
    });
    const ids = estudiantes.map((e) => e.id);
    const delDia = await tx.asistencia.findMany({ where: { fecha: fechaDb(fecha), estudianteId: { in: ids } }, select: { estudianteId: true, estado: true, detalle: true } });
    const desde = fechaDb(fecha);
    desde.setUTCDate(desde.getUTCDate() - 30);
    const mes = await tx.asistencia.findMany({ where: { fecha: { gte: desde, lte: fechaDb(fecha) }, estudianteId: { in: ids } }, select: { estudianteId: true, estado: true } });
    return {
      curso,
      fecha,
      estudiantes: estudiantes.map((e) => ({
        ...e,
        registro: delDia.find((d) => d.estudianteId === e.id) ?? null,
        resumen: resumirAsistencia(mes.filter((m) => m.estudianteId === e.id).map((m) => m.estado)),
      })),
    };
  });

export const guardarAsistencia = (u: Usuario, d: z.infer<typeof AsistenciaSchema>) =>
  conUsuario(u.id, async (tx) => {
    if (d.fecha > hoyBogota()) throw new ErrorUsuario('No se puede registrar asistencia de días futuros.');
    if (!(await puedeTomarLista(tx, u, d.cursoId))) throw new ErrorUsuario('No tienes clases en este curso.', 404);
    const delCurso = new Set((await tx.estudiante.findMany({ where: { cursoId: d.cursoId }, select: { id: true } })).map((e) => e.id));
    if (d.registros.some((r) => !delCurso.has(r.estudianteId))) throw new ErrorUsuario('Hay estudiantes que no son de este curso.');
    const fecha = fechaDb(d.fecha);
    const antes = new Map(
      (await tx.asistencia.findMany({ where: { fecha, estudianteId: { in: d.registros.map((r) => r.estudianteId) } }, select: { estudianteId: true, estado: true } }))
        .map((a) => [a.estudianteId, a.estado]),
    );
    const novedades = d.registros.filter((r) => (r.estado === 'AUSENTE' || r.estado === 'TARDE') && antes.get(r.estudianteId) !== r.estado);
    for (const r of d.registros) {
      const datos = { estado: r.estado, detalle: r.detalle || null, registradoPor: u.id };
      await tx.asistencia.upsert({
        where: { estudianteId_fecha: { estudianteId: r.estudianteId, fecha } },
        create: { estudianteId: r.estudianteId, fecha, ...datos },
        update: datos,
      });
    }
    if (novedades.length) {
      const nombres = new Map((await tx.estudiante.findMany({ where: { id: { in: novedades.map((n) => n.estudianteId) } }, select: { id: true, nombres: true } })).map((e) => [e.id, e.nombres]));
      const familias = await familiasDe(tx, novedades.map((n) => n.estudianteId));
      const dia = new Date(`${d.fecha}T12:00:00Z`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
      for (const n of novedades) {
        const nombre = nombres.get(n.estudianteId) ?? 'El estudiante';
        await avisar(tx, familias.get(n.estudianteId) ?? [], {
          tipo: 'ASISTENCIA',
          titulo: n.estado === 'AUSENTE' ? `${nombre} faltó a clase` : `${nombre} llegó tarde`,
          cuerpo: `Registro del ${dia}${n.detalle ? ` · ${n.detalle}` : ''}.`,
          enlace: `/estudiantes/${n.estudianteId}`,
        });
      }
    }
    return { guardados: d.registros.length, avisos: novedades.length };
  });

/** Resumen por estudiante visible (para familias y ficha) con las últimas faltas. */
export async function asistenciaDeTx(tx: Tx, estudianteIds: string[]) {
  const regs = await tx.asistencia.findMany({
    where: { estudianteId: { in: estudianteIds } },
    orderBy: { fecha: 'desc' },
    select: { estudianteId: true, fecha: true, estado: true, detalle: true },
  });
  const salida = new Map<string, { resumen: ResumenAsistencia; faltas: { fecha: string; estado: EstadoAsistencia; detalle: string | null }[] }>();
  for (const id of estudianteIds) {
    const suyos = regs.filter((r) => r.estudianteId === id);
    salida.set(id, {
      resumen: resumirAsistencia(suyos.map((r) => r.estado)),
      faltas: suyos.filter((r) => r.estado !== 'PRESENTE').slice(0, 8).map((r) => ({ fecha: aIso(r.fecha), estado: r.estado, detalle: r.detalle })),
    });
  }
  return salida;
}

/** Para el directivo: % de asistencia por curso en los últimos 30 días y ausentes de hoy. */
export async function asistenciaColegioTx(tx: Tx, u: Usuario) {
  const hoy = hoyBogota();
  const desde = fechaDb(hoy);
  desde.setUTCDate(desde.getUTCDate() - 30);
  const regs = await tx.asistencia.findMany({
    where: { fecha: { gte: desde }, estudiante: filtroVisibles(u) },
    select: { estado: true, fecha: true, estudiante: { select: { cursoId: true } } },
  });
  const porCurso = new Map<string, EstadoAsistencia[]>();
  for (const r of regs) {
    const k = r.estudiante.cursoId ?? '';
    (porCurso.get(k) ?? porCurso.set(k, []).get(k)!).push(r.estado);
  }
  return {
    porCurso: new Map([...porCurso].map(([k, v]) => [k, resumirAsistencia(v).porcentaje])),
    general: resumirAsistencia(regs.map((r) => r.estado)).porcentaje,
    ausentesHoy: regs.filter((r) => aIso(r.fecha) === hoy && r.estado === 'AUSENTE').length,
  };
}
