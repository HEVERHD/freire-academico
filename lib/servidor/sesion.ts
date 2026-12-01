import { ROLES, type Rol, type Usuario } from '../permisos.ts';
import { auth } from './auth.ts';
import { db } from './db.ts';

/**
 * Usuario de la sesión. La identidad sale SOLO de la cookie de sesión; el rol y el estado
 * se leen frescos de la base (si un directivo desactiva una cuenta, deja de entrar de inmediato).
 */
export async function usuarioDeHeaders(headers: Headers): Promise<Usuario | null> {
  const sesion = await auth().api.getSession({ headers });
  if (!sesion?.user?.id) return null;
  const u = await db().user.findUnique({
    where: { id: sesion.user.id },
    select: { id: true, name: true, email: true, rol: true, activo: true, debeCambiarClave: true },
  });
  if (!u?.activo || !ROLES.includes(u.rol as Rol)) return null;
  return { id: u.id, nombre: u.name, email: u.email, rol: u.rol as Rol, debeCambiarClave: u.debeCambiarClave };
}
