'use server';

import { headers } from 'next/headers';
import { EntrarDemoSchema } from '@/lib/esquemas.ts';
import { crearLimitador } from '@/lib/servidor/api.ts';
import { auth } from '@/lib/servidor/auth.ts';
import { credencialesDemo } from '@/lib/servidor/demo.ts';

const limite = crearLimitador(20, 60_000);

/** Inicio de sesión de demo (ver lib/servidor/demo.ts). Devuelve un error legible o null. */
export async function accionEntrarDemo(entrada: unknown): Promise<string | null> {
  const r = EntrarDemoSchema.safeParse(entrada);
  if (!r.success) return 'Solicitud inválida.';
  const cred = credencialesDemo(r.data.rol);
  if (!cred) return 'El modo presentación no está activo en este servidor.';
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
  if (!limite(ip)) return 'Demasiados intentos. Espera un minuto.';
  try {
    // nextCookies() de Better Auth deja la cookie de sesión (HttpOnly) en la respuesta de esta acción.
    await auth().api.signInEmail({ body: cred, headers: h });
    return null;
  } catch {
    return 'No se pudo entrar. ¿Está cargada la semilla de demo?';
  }
}
