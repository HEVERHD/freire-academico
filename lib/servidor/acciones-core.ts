import type { z } from 'zod';
import { puede, type Accion, type Usuario } from '../permisos.ts';

/**
 * Envoltura común de todas las acciones del servidor (server actions):
 * sesión → límite → permiso por acción → validación con esquema → ejecución.
 * Los errores internos nunca se devuelven al cliente; solo los de ErrorUsuario (mensajes pensados para la persona).
 */
export type Resultado<T = undefined> =
  | { ok: true; datos: T }
  | { ok: false; codigo: 400 | 401 | 403 | 404 | 409 | 429 | 500; error: string; campos?: Record<string, string> };

/** Error con un mensaje apto para mostrar (validaciones de negocio). */
export class ErrorUsuario extends Error {
  constructor(mensaje: string, readonly codigo: 400 | 403 | 404 | 409 = 400) {
    super(mensaje);
  }
}

export interface DepsAccion {
  usuario: () => Promise<Usuario | null>;
  limite: (clave: string) => boolean;
  /** Para registrar errores internos sin datos personales. */
  registrar?: (accion: string, e: unknown) => void;
}

export async function ejecutar<S extends z.ZodType, T>(
  deps: DepsAccion,
  accion: Accion,
  esquema: S,
  entrada: unknown,
  fn: (u: Usuario, datos: z.infer<S>) => Promise<T>,
): Promise<Resultado<T>> {
  let u: Usuario | null;
  try { u = await deps.usuario(); } catch { return { ok: false, codigo: 500, error: 'Servicio no disponible. Intenta de nuevo.' }; }
  if (!u) return { ok: false, codigo: 401, error: 'Tu sesión terminó. Vuelve a ingresar.' };
  if (!deps.limite(u.id)) return { ok: false, codigo: 429, error: 'Demasiadas solicitudes. Espera un momento.' };
  if (!puede(u.rol, accion)) return { ok: false, codigo: 403, error: 'Tu perfil no puede realizar esta acción.' };
  if (u.debeCambiarClave && accion !== 'cuenta:propia') return { ok: false, codigo: 403, error: 'Primero cambia tu contraseña temporal.' };
  const r = esquema.safeParse(entrada);
  if (!r.success) {
    const campos: Record<string, string> = {};
    for (const i of r.error.issues) campos[i.path.join('.') || '_'] ??= i.message;
    return { ok: false, codigo: 400, error: 'Revisa los datos.', campos };
  }
  try {
    return { ok: true, datos: await fn(u, r.data) };
  } catch (e) {
    if (e instanceof ErrorUsuario) return { ok: false, codigo: e.codigo, error: e.message };
    // Violación de RLS u otra restricción de la base: no se revela el detalle.
    deps.registrar?.(accion, e);
    return { ok: false, codigo: 500, error: 'No se pudo guardar. Si el problema sigue, avisa a la coordinación.' };
  }
}
