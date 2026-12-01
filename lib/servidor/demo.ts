import type { Rol } from '../permisos.ts';

/**
 * Modo presentación (solo para la demo): botones de "entrar como…" en la pantalla de ingreso.
 *
 * Reglas de seguridad:
 * - Solo existe si el servidor tiene MODO_DEMO="true" Y la contraseña de demo (SEMILLA_CLAVE). En producción
 *   no se define y la función ni siquiera aparece.
 * - No salta la autenticación: el servidor inicia sesión con Better Auth usando la contraseña de demo, que nunca
 *   llega al navegador.
 * - Solo sirve para las cuentas ficticias de la lista (dominio .test, que no existe en internet).
 */
export const CUENTAS_DEMO: Record<Rol, { email: string; quien: string; descripcion: string }> = {
  DIRECTIVO: { email: 'directivo@freire.test', quien: 'Dirección', descripcion: 'Resumen, alertas, usuarios y configuración' },
  DOCENTE: { email: 'docente1@freire.test', quien: 'Prof. Andrés Mejía', descripcion: 'Planillas, asistencia y comunicados de curso' },
  ACUDIENTE: { email: 'acudiente1@freire.test', quien: 'Carolina Ríos (mamá)', descripcion: 'Notas, faltas y avisos de sus dos hijos' },
  ESTUDIANTE: { email: 'estudiante1@freire.test', quien: 'Valentina Ríos, 5° A', descripcion: 'Sus notas, asistencia y boletín' },
};

export function modoDemo(env: Record<string, string | undefined> = process.env): boolean {
  return env.MODO_DEMO === 'true' && (env.SEMILLA_CLAVE ?? '').length >= 10;
}

/** Credenciales para el inicio de sesión de demo, o null si no está permitido. */
export function credencialesDemo(rol: Rol, env: Record<string, string | undefined> = process.env): { email: string; password: string } | null {
  if (!modoDemo(env)) return null;
  const c = CUENTAS_DEMO[rol];
  if (!c || !c.email.endsWith('@freire.test')) return null;
  return { email: c.email, password: env.SEMILLA_CLAVE! };
}
