import { betterAuth } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { normalizarCorreo } from '../correo.ts';
import { hashClave, verificarClave } from './clave.ts';
import { db } from './db.ts';

/**
 * Correo + contraseña (Argon2id). Sin registro público: las cuentas las crea un directivo.
 * Sesión guardada en la base de datos y enviada en cookie HttpOnly (+ Secure en producción).
 * Secretos (BETTER_AUTH_SECRET) solo por variables de entorno / gestor de secretos.
 */
let instancia: ReturnType<typeof crear> | undefined;

function crear() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: prismaAdapter(db(), { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      password: {
        hash: hashClave,
        verify: ({ hash, password }) => verificarClave(hash, password),
      },
    },
    hooks: {
      // Correo en minúsculas y dominio en Punycode antes de buscar la cuenta.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== '/sign-in/email' || typeof ctx.body?.email !== 'string') return;
        const email = normalizarCorreo(ctx.body.email);
        if (email) return { context: { ...ctx, body: { ...ctx.body, email } } };
      }),
    },
    databaseHooks: {
      session: {
        create: {
          // Un usuario desactivado no puede abrir sesión.
          before: async (sesion) => {
            const u = await db().user.findUnique({ where: { id: sesion.userId }, select: { activo: true } });
            if (!u?.activo) return false;
          },
        },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 3, updateAge: 60 * 60 * 12 },
    advanced: { useSecureCookies: process.env.NODE_ENV === 'production' },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 30,
      customRules: { '/sign-in/email': { window: 60, max: 5 } },
    },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  });
}

export function auth() {
  return (instancia ??= crear());
}
