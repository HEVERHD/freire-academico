import { crearLimitador } from './api.ts';
import type { DepsTareasArchivos } from './api-tareas.ts';
import { usuarioDeHeaders } from './sesion.ts';
import { leerArchivo, subirArchivo } from './tareas.ts';

/** Dependencias reales de las rutas de evidencias. Subir tiene su propio límite (más estricto). */
const base = {
  usuario: (req: Request) => usuarioDeHeaders(req.headers),
  origenPublico: process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL).origin : undefined,
  subir: subirArchivo,
  leer: leerArchivo,
  registrar: (e: unknown) => console.error('[tareas:archivo]', e instanceof Error ? e.name : 'error'),
};
export const depsSubida: DepsTareasArchivos = { ...base, limite: crearLimitador(30, 60_000) };
export const depsLectura: DepsTareasArchivos = { ...base, limite: crearLimitador(240, 60_000) };
