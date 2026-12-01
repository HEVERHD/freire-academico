import type { z } from 'zod';
import type { ComunicadoSchema } from '../esquemas.ts';
import type { Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { conUsuario, type Tx } from './db.ts';
import { avisar } from './notificaciones.ts';

/**
 * Comunicados (circulares) con confirmación de lectura.
 * RLS: cada quien ve los del colegio, los de cursos donde tiene estudiantes visibles y los propios;
 * el docente solo publica a cursos donde dicta; las lecturas solo las ven el lector, el autor y el directivo.
 */

/** Familias destinatarias: acudientes (y cuentas de estudiante) del colegio o de un curso. */
async function destinatarios(tx: Tx, cursoId: string | null): Promise<{ familias: Map<string, string>; cuentas: string[] }> {
  const vinculos = await tx.acudienteEstudiante.findMany({
    where: { acudiente: { activo: true }, estudiante: { activo: true, ...(cursoId ? { cursoId } : {}) } },
    select: { acudienteId: true, acudiente: { select: { name: true } } },
  });
  const estudiantes = await tx.estudiante.findMany({
    where: { activo: true, usuarioId: { not: null }, ...(cursoId ? { cursoId } : {}) },
    select: { usuarioId: true },
  });
  const familias = new Map(vinculos.map((v) => [v.acudienteId, v.acudiente.name]));
  return { familias, cuentas: [...familias.keys(), ...estudiantes.map((e) => e.usuarioId!)] };
}

export interface ComunicadoVista {
  id: string;
  titulo: string;
  cuerpo: string;
  alcance: 'COLEGIO' | 'CURSO';
  curso: string | null;
  autor: string;
  fecha: string;
  requiereConfirmacion: boolean;
  leidoPorMi: boolean;
  esMio: boolean;
  /** Solo para el autor y el directivo */
  estadisticas: { leidos: number; total: number; pendientes: string[] } | null;
}

export const listarComunicados = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const lista = await tx.comunicado.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true, titulo: true, cuerpo: true, alcance: true, cursoId: true, autorId: true, requiereConfirmacion: true, createdAt: true,
        curso: { select: { nombre: true } },
        autor: { select: { name: true } },
        lecturas: { select: { usuarioId: true } }, // RLS: el lector ve la suya; autor y directivo, todas
      },
    });
    const salida: ComunicadoVista[] = [];
    for (const c of lista) {
      const esMio = c.autorId === u.id;
      let estadisticas: ComunicadoVista['estadisticas'] = null;
      if (esMio || u.rol === 'DIRECTIVO') {
        const { familias } = await destinatarios(tx, c.alcance === 'CURSO' ? c.cursoId : null);
        const leyeron = new Set(c.lecturas.map((l) => l.usuarioId));
        estadisticas = {
          leidos: [...familias.keys()].filter((id) => leyeron.has(id)).length,
          total: familias.size,
          pendientes: [...familias].filter(([id]) => !leyeron.has(id)).map(([, nombre]) => nombre).sort((a, b) => a.localeCompare(b, 'es')),
        };
      }
      salida.push({
        id: c.id, titulo: c.titulo, cuerpo: c.cuerpo, alcance: c.alcance, curso: c.curso?.nombre ?? null, autor: c.autor.name,
        fecha: c.createdAt.toISOString(), requiereConfirmacion: c.requiereConfirmacion,
        leidoPorMi: c.lecturas.some((l) => l.usuarioId === u.id), esMio, estadisticas,
      });
    }
    return salida;
  });

/** Cursos a los que el usuario puede publicar (directivo: todos; docente: donde dicta). */
export const cursosParaPublicar = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const cfg = await tx.configuracion.findUnique({ where: { id: 1 }, select: { anioLectivo: true } });
    return tx.curso.findMany({
      where: { anio: cfg?.anioLectivo, ...(u.rol === 'DIRECTIVO' ? {} : { docentes: { some: { docenteId: u.id } } }) },
      orderBy: [{ grado: 'asc' }, { nombre: 'asc' }],
      select: { id: true, nombre: true },
    });
  });

export const publicarComunicado = (u: Usuario, d: z.infer<typeof ComunicadoSchema>) =>
  conUsuario(u.id, async (tx) => {
    if (u.rol === 'DOCENTE') {
      if (d.alcance !== 'CURSO') throw new ErrorUsuario('Como docente puedes publicar solo a tus cursos.', 403);
      if (!(await tx.docenteCurso.findFirst({ where: { docenteId: u.id, cursoId: d.cursoId }, select: { cursoId: true } }))) {
        throw new ErrorUsuario('No tienes clases en ese curso.', 404);
      }
    }
    const cursoId = d.alcance === 'CURSO' ? d.cursoId! : null;
    const curso = cursoId ? await tx.curso.findUnique({ where: { id: cursoId }, select: { nombre: true } }) : null;
    if (cursoId && !curso) throw new ErrorUsuario('El curso no existe.', 404);
    const c = await tx.comunicado.create({
      data: { titulo: d.titulo, cuerpo: d.cuerpo, alcance: d.alcance, cursoId, autorId: u.id, requiereConfirmacion: d.requiereConfirmacion },
      select: { id: true },
    });
    const { cuentas } = await destinatarios(tx, cursoId);
    const notificados = await avisar(tx, cuentas.filter((id) => id !== u.id), {
      tipo: 'COMUNICADO',
      titulo: `Nuevo comunicado${curso ? ` · ${curso.nombre}` : ''}`,
      cuerpo: d.titulo,
      enlace: `/comunicados#${c.id}`,
    });
    return { id: c.id, notificados };
  });

export const confirmarLectura = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    if (!(await tx.comunicado.findUnique({ where: { id }, select: { id: true } }))) throw new ErrorUsuario('Comunicado no encontrado.', 404);
    await tx.comunicadoLectura.createMany({ data: [{ comunicadoId: id, usuarioId: u.id }], skipDuplicates: true });
    return { ok: true };
  });

export const borrarComunicado = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    const r = await tx.comunicado.deleteMany({ where: { id, ...(u.rol === 'DIRECTIVO' ? {} : { autorId: u.id }) } });
    if (r.count === 0) throw new ErrorUsuario('Comunicado no encontrado.', 404);
    return { ok: true };
  });

/** Comunicados que el usuario aún no ha confirmado (para el aviso del inicio). */
export const pendientesDeConfirmar = (u: Usuario) =>
  conUsuario(u.id, (tx) =>
    tx.comunicado.count({ where: { requiereConfirmacion: true, autorId: { not: u.id }, lecturas: { none: { usuarioId: u.id } } } }),
  );
