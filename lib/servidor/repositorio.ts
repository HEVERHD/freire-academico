import type { Prisma } from '../generated/prisma/client.ts';
import type { EstudianteNuevo } from '../esquemas.ts';
import type { Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { conUsuario } from './db.ts';

export interface EstudianteVista {
  id: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  curso: string | null;
}

/**
 * Filtro por relación (capa 1). Repite a propósito lo que hace el RLS (capa 2):
 * si una de las dos falla, la otra sigue protegiendo.
 */
export function filtroVisibles(u: Usuario): Prisma.EstudianteWhereInput {
  switch (u.rol) {
    case 'DIRECTIVO':
      return {};
    case 'DOCENTE':
      return { curso: { docentes: { some: { docenteId: u.id } } } };
    case 'ACUDIENTE':
      return { acudientes: { some: { acudienteId: u.id } } };
    case 'ESTUDIANTE':
      return { usuarioId: u.id };
  }
}

const SELECCION = {
  id: true,
  codigo: true,
  nombres: true,
  apellidos: true,
  curso: { select: { nombre: true } },
} as const;

const aVista = (e: { id: string; codigo: string; nombres: string; apellidos: string; curso: { nombre: string } | null }): EstudianteVista => ({
  id: e.id,
  codigo: e.codigo,
  nombres: e.nombres,
  apellidos: e.apellidos,
  curso: e.curso?.nombre ?? null,
});

export const listarEstudiantes = (u: Usuario) =>
  conUsuario(u.id, async (tx) =>
    (
      await tx.estudiante.findMany({
        where: { activo: true, ...filtroVisibles(u) },
        select: SELECCION,
        orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
      })
    ).map(aVista),
  );

export const obtenerEstudiante = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    const e = await tx.estudiante.findFirst({ where: { id, ...filtroVisibles(u) }, select: SELECCION });
    return e ? aVista(e) : null;
  });

export class CursoInexistente extends ErrorUsuario {
  constructor() {
    super('El curso no existe.', 404);
  }
}

/** Solo directivos (lo verifica la API y lo vuelve a exigir el RLS). El código sale de una secuencia. */
export const crearEstudiante = (u: Usuario, datos: EstudianteNuevo) =>
  conUsuario(u.id, async (tx) => {
    if (datos.cursoId && !(await tx.curso.findUnique({ where: { id: datos.cursoId }, select: { id: true } }))) {
      throw new CursoInexistente();
    }
    const cfg = await tx.configuracion.findUnique({ where: { id: 1 }, select: { prefijoCodigo: true } });
    const [{ n }] = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('estudiante_codigo_seq') AS n`;
    const anio = new Date().toLocaleString('en-US', { timeZone: 'America/Bogota', year: 'numeric' });
    const codigo = `${cfg?.prefijoCodigo ?? 'EST'}-${anio}-${String(n).padStart(4, '0')}`;
    const e = await tx.estudiante.create({
      data: { codigo, nombres: datos.nombres, apellidos: datos.apellidos, cursoId: datos.cursoId },
      select: SELECCION,
    });
    return aVista(e);
  });
