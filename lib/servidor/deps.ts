import { crearLimitador, type DepsEstudiantes } from './api.ts';
import { crearEstudiante, CursoInexistente, listarEstudiantes, obtenerEstudiante } from './repositorio.ts';
import { usuarioDeHeaders } from './sesion.ts';

/** Dependencias reales de la API (Better Auth + Prisma). */
const limite = crearLimitador(120, 60_000);

export const depsEstudiantes: DepsEstudiantes = {
  usuario: (req) => usuarioDeHeaders(req.headers),
  limite,
  origenPublico: process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL).origin : undefined,
  listar: listarEstudiantes,
  obtener: obtenerEstudiante,
  crear: crearEstudiante,
  esCursoInexistente: (e) => e instanceof CursoInexistente,
};
