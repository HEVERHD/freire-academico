import { randomUUID } from 'node:crypto';
import { hoyBogota } from '../asistencia.ts';
import { EvidenciaInvalida, MAX_ARCHIVOS_INTENTO, nombreSeguro, prepararEvidencia } from '../evidencia.ts';
import type { z } from 'zod';
import type { EntregaSchema, RevisionSchema, TareaEdicionSchema, TareaSchema } from '../esquemas.ts';
import type { Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { almacen } from './almacen.ts';
import { conUsuario, type Tx } from './db.ts';
import { avisar, familiasDe } from './notificaciones.ts';
import { filtroVisibles } from './repositorio.ts';

/**
 * Tareas de recuperación con evidencia. Dos capas: aquí se verifica la relación con el estudiante y el
 * estado; debajo, el RLS (quién ve qué) y el disparador tarea_proteger (qué puede cambiar cada rol).
 * Los archivos se guardan limpios (sin GPS ni metadatos) en el almacén privado; la base solo guarda la clave.
 */

import type { EstadoTarea } from '../tareas.ts';
export type { EstadoTarea };

export interface ArchivoVista { id: string; nombre: string; tipo: string; tamano: number; intento: number; fecha: string }

export interface TareaVista {
  id: string;
  titulo: string;
  instrucciones: string;
  fechaLimite: string;
  fechaFalta: string | null;
  estado: EstadoTarea;
  intento: number;
  vencida: boolean;
  materia: string | null;
  estudiante: { id: string; nombre: string; curso: string | null };
  autor: string;
  esAutor: boolean;
  comentarioEntrega: string | null;
  entregadaEn: string | null;
  entregadaPor: string | null;
  comentarioRevision: string | null;
  revisadaEn: string | null;
  revisadaPor: string | null;
  archivos: ArchivoVista[];
  creada: string;
}

const esStaff = (u: Usuario) => u.rol === 'DIRECTIVO' || u.rol === 'DOCENTE';
const esFamilia = (u: Usuario) => u.rol === 'ACUDIENTE' || u.rol === 'ESTUDIANTE';
const iso = (d: Date) => d.toISOString().slice(0, 10);
const fechaLarga = (f: string) =>
  new Date(`${f}T12:00:00Z`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' });

const SEL = {
  id: true, titulo: true, instrucciones: true, fechaLimite: true, fechaFalta: true, estado: true, intento: true,
  autorId: true, comentarioEntrega: true, entregadaEn: true, entregadaPor: true, comentarioRevision: true,
  revisadaEn: true, revisadaPor: true, createdAt: true,
  materia: { select: { nombre: true } },
  autor: { select: { name: true } },
  estudiante: { select: { id: true, nombres: true, apellidos: true, curso: { select: { nombre: true } } } },
  archivos: { orderBy: { createdAt: 'asc' as const }, select: { id: true, nombre: true, tipo: true, tamano: true, intento: true, createdAt: true } },
} as const;

type Fila = Awaited<ReturnType<typeof filasTx>>[number];

function filasTx(tx: Tx, u: Usuario, where: object, take = 300) {
  return tx.tarea.findMany({
    where: { ...where, estudiante: filtroVisibles(u) },
    select: SEL,
    orderBy: [{ fechaLimite: 'asc' }, { createdAt: 'desc' }],
    take,
  });
}

async function vistasTx(tx: Tx, u: Usuario, filas: Fila[]): Promise<TareaVista[]> {
  const ids = new Set<string>();
  for (const f of filas) { if (f.entregadaPor) ids.add(f.entregadaPor); if (f.revisadaPor) ids.add(f.revisadaPor); }
  const nombres = new Map(
    ids.size ? (await tx.user.findMany({ where: { id: { in: [...ids] } }, select: { id: true, name: true } })).map((x) => [x.id, x.name]) : [],
  );
  const hoy = hoyBogota();
  return filas.map((f) => {
    const limite = iso(f.fechaLimite);
    return {
      id: f.id,
      titulo: f.titulo,
      instrucciones: f.instrucciones,
      fechaLimite: limite,
      fechaFalta: f.fechaFalta ? iso(f.fechaFalta) : null,
      estado: f.estado,
      intento: f.intento,
      vencida: (f.estado === 'ASIGNADA' || f.estado === 'DEVUELTA') && limite < hoy,
      materia: f.materia?.nombre ?? null,
      estudiante: { id: f.estudiante.id, nombre: `${f.estudiante.nombres} ${f.estudiante.apellidos}`, curso: f.estudiante.curso?.nombre ?? null },
      autor: f.autor.name,
      esAutor: f.autorId === u.id,
      comentarioEntrega: f.comentarioEntrega,
      entregadaEn: f.entregadaEn?.toISOString() ?? null,
      entregadaPor: f.entregadaPor ? (nombres.get(f.entregadaPor) ?? null) : null,
      comentarioRevision: f.comentarioRevision,
      revisadaEn: f.revisadaEn?.toISOString() ?? null,
      revisadaPor: f.revisadaPor ? (nombres.get(f.revisadaPor) ?? null) : null,
      archivos: f.archivos.map((a) => ({ id: a.id, nombre: a.nombre, tipo: a.tipo, tamano: a.tamano, intento: a.intento, fecha: a.createdAt.toISOString() })),
      creada: f.createdAt.toISOString(),
    };
  });
}

/* ═════════════ Lectura ═════════════ */

const ORDEN: Record<EstadoTarea, number> = { ENTREGADA: 0, DEVUELTA: 1, ASIGNADA: 2, APROBADA: 3 };

/** Todas las tareas visibles. Para el docente/directivo primero lo que espera revisión; para la familia, lo pendiente. */
export const listarTareas = (u: Usuario, filtro: { estudianteId?: string } = {}) =>
  conUsuario(u.id, async (tx) => {
    const filas = await filasTx(tx, u, filtro.estudianteId ? { estudianteId: filtro.estudianteId } : {});
    const vistas = await vistasTx(tx, u, filas);
    const orden = esStaff(u) ? ORDEN : { DEVUELTA: 0, ASIGNADA: 1, ENTREGADA: 2, APROBADA: 3 };
    return vistas.sort((a, b) => orden[a.estado] - orden[b.estado] || a.fechaLimite.localeCompare(b.fechaLimite));
  });

export const obtenerTarea = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    const filas = await filasTx(tx, u, { id }, 1);
    return filas.length ? (await vistasTx(tx, u, filas))[0] : null;
  });

/** Estudiantes que ya tienen tarea por la falta de ese día (para no asignarla dos veces). */
export const conTareaDelDia = (u: Usuario, estudianteIds: string[], fecha: string) =>
  conUsuario(u.id, async (tx) => {
    if (!estudianteIds.length) return [];
    const t = await tx.tarea.findMany({
      where: { estudianteId: { in: estudianteIds }, fechaFalta: new Date(`${fecha}T00:00:00Z`), estudiante: filtroVisibles(u) },
      select: { estudianteId: true },
      distinct: ['estudianteId'],
    });
    return t.map((x) => x.estudianteId);
  });

/** Para el aviso del menú: lo que me toca a mí (revisar, o entregar). */
export const contarPendientesTareas = (u: Usuario) =>
  conUsuario(u.id, (tx) =>
    tx.tarea.count({
      where: esStaff(u)
        ? { estado: 'ENTREGADA', ...(u.rol === 'DOCENTE' ? { autorId: u.id } : {}), estudiante: filtroVisibles(u) }
        : { estado: { in: ['ASIGNADA', 'DEVUELTA'] }, estudiante: filtroVisibles(u) },
    }),
  );

/** Materias que puede elegir al asignar: las que dicta en ese curso (directivo: todas las activas). */
export const materiasParaTarea = (u: Usuario, cursoId: string | null) =>
  conUsuario(u.id, async (tx) => {
    if (u.rol === 'DIRECTIVO') return tx.materia.findMany({ where: { activa: true }, select: { id: true, nombre: true }, orderBy: { nombre: 'asc' } });
    if (u.rol !== 'DOCENTE' || !cursoId) return [];
    const a = await tx.docenteCurso.findMany({
      where: { docenteId: u.id, cursoId, materia: { activa: true } },
      select: { materia: { select: { id: true, nombre: true } } },
      orderBy: { materia: { nombre: 'asc' } },
    });
    return a.map((x) => x.materia);
  });

/* ═════════════ Docente / directivo ═════════════ */

export async function asignarTarea(u: Usuario, d: z.infer<typeof TareaSchema>) {
  if (!esStaff(u)) throw new ErrorUsuario('Tu perfil no puede asignar tareas.', 403);
  if (d.fechaLimite < hoyBogota()) throw new ErrorUsuario('La fecha de entrega ya pasó. Elige hoy o un día futuro.');
  const ids = [...new Set(d.estudianteIds)];
  return conUsuario(u.id, async (tx) => {
    const est = await tx.estudiante.findMany({
      where: { id: { in: ids }, activo: true, ...filtroVisibles(u) },
      select: { id: true, nombres: true, cursoId: true },
    });
    if (est.length !== ids.length) throw new ErrorUsuario('Alguno de los estudiantes no está en tus cursos.', 404);
    let materia: string | null = null;
    if (d.materiaId) {
      const m = await tx.materia.findFirst({ where: { id: d.materiaId }, select: { nombre: true } });
      if (!m) throw new ErrorUsuario('La materia no existe.', 404);
      materia = m.nombre;
      if (u.rol === 'DOCENTE') {
        const cursos = [...new Set(est.map((e) => e.cursoId).filter((c): c is string => !!c))];
        const dicta = await tx.docenteCurso.count({ where: { docenteId: u.id, materiaId: d.materiaId, cursoId: { in: cursos } } });
        if (dicta !== cursos.length || cursos.length === 0) throw new ErrorUsuario('No dictas esa materia en el curso del estudiante.', 403);
      }
    }
    const filas = est.map((e) => ({
      id: randomUUID(),
      estudianteId: e.id,
      materiaId: d.materiaId ?? null,
      fechaFalta: d.fechaFalta ? new Date(`${d.fechaFalta}T00:00:00Z`) : null,
      titulo: d.titulo,
      instrucciones: d.instrucciones,
      fechaLimite: new Date(`${d.fechaLimite}T00:00:00Z`),
      autorId: u.id,
    }));
    await tx.tarea.createMany({ data: filas });
    const familias = await familiasDe(tx, ids);
    for (const f of filas) {
      const e = est.find((x) => x.id === f.estudianteId)!;
      await avisar(tx, familias.get(e.id) ?? [], {
        tipo: 'TAREA',
        titulo: `Nueva tarea${materia ? ` de ${materia}` : ''} · ${e.nombres}`,
        cuerpo: `${d.titulo}. Entrega hasta el ${fechaLarga(d.fechaLimite)}. Sube fotos o un PDF del trabajo.`,
        enlace: `/tareas/${f.id}`,
      });
    }
    return { creadas: filas.length, ids: filas.map((f) => f.id) };
  });
}

export async function editarTarea(u: Usuario, d: z.infer<typeof TareaEdicionSchema>) {
  if (!esStaff(u)) throw new ErrorUsuario('Tu perfil no puede editar tareas.', 403);
  return conUsuario(u.id, async (tx) => {
    const t = await tx.tarea.findFirst({ where: { id: d.id, estudiante: filtroVisibles(u) }, select: { estado: true } });
    if (!t) throw new ErrorUsuario('Tarea no encontrada.', 404);
    if (t.estado === 'APROBADA') throw new ErrorUsuario('La tarea ya fue aprobada; no se puede cambiar.', 409);
    await tx.tarea.update({
      where: { id: d.id },
      data: { titulo: d.titulo, instrucciones: d.instrucciones, fechaLimite: new Date(`${d.fechaLimite}T00:00:00Z`) },
    });
  });
}

export async function revisarTarea(u: Usuario, d: z.infer<typeof RevisionSchema>) {
  if (!esStaff(u)) throw new ErrorUsuario('Tu perfil no puede revisar tareas.', 403);
  return conUsuario(u.id, async (tx) => {
    const t = await tx.tarea.findFirst({
      where: { id: d.id, estudiante: filtroVisibles(u) },
      select: { estado: true, intento: true, titulo: true, estudiante: { select: { id: true, nombres: true } } },
    });
    if (!t) throw new ErrorUsuario('Tarea no encontrada.', 404);
    if (t.estado === 'APROBADA') throw new ErrorUsuario('Esta tarea ya estaba aprobada.', 409);
    if (d.decision === 'DEVOLVER' && t.estado !== 'ENTREGADA') throw new ErrorUsuario('Solo se puede devolver una tarea entregada.', 409);
    const aprobar = d.decision === 'APROBAR';
    await tx.tarea.update({
      where: { id: d.id },
      data: {
        estado: aprobar ? 'APROBADA' : 'DEVUELTA',
        intento: aprobar ? t.intento : t.intento + 1,
        comentarioRevision: d.comentario || null,
        revisadaPor: u.id,
        revisadaEn: new Date(),
      },
    });
    const familias = await familiasDe(tx, [t.estudiante.id]);
    await avisar(tx, familias.get(t.estudiante.id) ?? [], aprobar
      ? { tipo: 'TAREA', titulo: `Tarea aprobada ✓ · ${t.estudiante.nombres}`, cuerpo: `${t.titulo}${d.comentario ? `: ${d.comentario}` : '.'}`, enlace: `/tareas/${d.id}` }
      : { tipo: 'TAREA', titulo: `Tarea por corregir · ${t.estudiante.nombres}`, cuerpo: `${t.titulo}: ${d.comentario}`, enlace: `/tareas/${d.id}` });
  });
}

export async function eliminarTarea(u: Usuario, id: string) {
  if (!esStaff(u)) throw new ErrorUsuario('Tu perfil no puede eliminar tareas.', 403);
  const claves = await conUsuario(u.id, async (tx) => {
    const t = await tx.tarea.findFirst({
      where: { id, estudiante: filtroVisibles(u) },
      select: { autorId: true, estado: true, archivos: { select: { clave: true } } },
    });
    if (!t) throw new ErrorUsuario('Tarea no encontrada.', 404);
    if (u.rol === 'DOCENTE' && (t.autorId !== u.id || t.estado !== 'ASIGNADA' || t.archivos.length))
      throw new ErrorUsuario('Solo puedes eliminar tareas tuyas que la familia aún no ha empezado a entregar.', 409);
    const r = await tx.tarea.deleteMany({ where: { id } });
    if (r.count !== 1) throw new ErrorUsuario('No se pudo eliminar la tarea.', 409);
    return t.archivos.map((a) => a.clave);
  });
  await borrarClaves(claves);
}

/* ═════════════ Familia ═════════════ */

async function tareaAbiertaTx(tx: Tx, u: Usuario, id: string) {
  const t = await tx.tarea.findFirst({
    where: { id, estudiante: filtroVisibles(u) },
    select: { id: true, estado: true, intento: true, titulo: true, autorId: true, estudiante: { select: { nombres: true } } },
  });
  if (!t) throw new ErrorUsuario('Tarea no encontrada.', 404);
  if (t.estado !== 'ASIGNADA' && t.estado !== 'DEVUELTA')
    throw new ErrorUsuario(t.estado === 'ENTREGADA' ? 'La tarea ya fue entregada y está en revisión.' : 'La tarea ya fue aprobada.', 409);
  return t;
}

/** Recibe un archivo (ya leído por la ruta), lo limpia, lo guarda y lo registra. */
export async function subirArchivo(u: Usuario, tareaId: string, nombreOriginal: string, bytes: Uint8Array): Promise<ArchivoVista> {
  if (!esFamilia(u)) throw new ErrorUsuario('Solo la familia o el estudiante suben la evidencia.', 403);
  let limpia;
  try { limpia = prepararEvidencia(bytes); }
  catch (e) { if (e instanceof EvidenciaInvalida) throw new ErrorUsuario(e.message); throw e; }

  // 1) ¿puede subir? (la base lo vuelve a exigir al insertar)
  const intento = await conUsuario(u.id, async (tx) => {
    const t = await tareaAbiertaTx(tx, u, tareaId);
    const n = await tx.archivoTarea.count({ where: { tareaId, intento: t.intento } });
    if (n >= MAX_ARCHIVOS_INTENTO) throw new ErrorUsuario(`Máximo ${MAX_ARCHIVOS_INTENTO} archivos por entrega. Quita uno para subir otro.`, 409);
    return t.intento;
  });

  // 2) guarda el archivo fuera de la transacción (puede tardar) y 3) lo registra; si falla, se borra.
  const clave = `tareas/${tareaId}/${randomUUID()}.${limpia.extension}`;
  await almacen().guardar(clave, limpia.bytes, limpia.tipo);
  try {
    const a = await conUsuario(u.id, async (tx) => {
      await tareaAbiertaTx(tx, u, tareaId);
      return tx.archivoTarea.create({
        data: { tareaId, intento, nombre: nombreSeguro(nombreOriginal, limpia.extension), tipo: limpia.tipo, tamano: limpia.bytes.length, clave, subidoPor: u.id },
        select: { id: true, nombre: true, tipo: true, tamano: true, intento: true, createdAt: true },
      });
    });
    return { id: a.id, nombre: a.nombre, tipo: a.tipo, tamano: a.tamano, intento: a.intento, fecha: a.createdAt.toISOString() };
  } catch (e) {
    await borrarClaves([clave]);
    throw e;
  }
}

export async function quitarArchivo(u: Usuario, archivoId: string) {
  if (!esFamilia(u)) throw new ErrorUsuario('Solo quien subió el archivo puede quitarlo.', 403);
  const clave = await conUsuario(u.id, async (tx) => {
    const a = await tx.archivoTarea.findFirst({
      where: { id: archivoId, subidoPor: u.id, tarea: { estudiante: filtroVisibles(u) } },
      select: { clave: true, tareaId: true },
    });
    if (!a) throw new ErrorUsuario('Archivo no encontrado.', 404);
    await tareaAbiertaTx(tx, u, a.tareaId);
    const r = await tx.archivoTarea.deleteMany({ where: { id: archivoId } });
    if (r.count !== 1) throw new ErrorUsuario('No se pudo quitar el archivo.', 409);
    return a.clave;
  });
  await borrarClaves([clave]);
}

export async function entregarTarea(u: Usuario, d: z.infer<typeof EntregaSchema>) {
  if (!esFamilia(u)) throw new ErrorUsuario('Solo la familia o el estudiante entregan la tarea.', 403);
  return conUsuario(u.id, async (tx) => {
    const t = await tareaAbiertaTx(tx, u, d.id);
    const n = await tx.archivoTarea.count({ where: { tareaId: d.id, intento: t.intento } });
    if (n === 0) throw new ErrorUsuario('Sube al menos una foto o un PDF antes de entregar.');
    await tx.tarea.update({
      where: { id: d.id },
      data: { estado: 'ENTREGADA', comentarioEntrega: d.comentario || null, entregadaPor: u.id, entregadaEn: new Date() },
    });
    await avisar(tx, [t.autorId], {
      tipo: 'TAREA',
      titulo: `Tarea entregada · ${t.estudiante.nombres}`,
      cuerpo: `${t.titulo} — ${n} archivo${n === 1 ? '' : 's'} para revisar.`,
      enlace: `/tareas/${d.id}`,
    });
  });
}

/* ═════════════ Archivos ═════════════ */

/** Devuelve el archivo solo si quien pregunta puede ver la tarea (RLS + relación). */
export async function leerArchivo(u: Usuario, archivoId: string) {
  const a = await conUsuario(u.id, (tx) =>
    tx.archivoTarea.findFirst({
      where: { id: archivoId, tarea: { estudiante: filtroVisibles(u) } },
      select: { clave: true, nombre: true, tipo: true },
    }),
  );
  if (!a) return null;
  const bytes = await almacen().leer(a.clave);
  return bytes ? { bytes, nombre: a.nombre, tipo: a.tipo } : null;
}

async function borrarClaves(claves: string[]) {
  for (const c of claves) {
    // Si el almacén falla, queda un archivo huérfano (sin registro, nadie puede pedirlo); se registra sin datos personales.
    try { await almacen().borrar(c); } catch (e) { console.error('[almacen:borrar]', e instanceof Error ? e.name : 'error'); }
  }
}
