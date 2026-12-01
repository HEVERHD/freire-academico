import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

/**
 * Cliente de Prisma con el rol de la app (freire_app: sin DDL ni BYPASSRLS).
 * Se crea al primer uso, así el build no necesita la base de datos.
 */
let cliente: PrismaClient | undefined;
const global = globalThis as unknown as { __freirePrisma?: PrismaClient };

export function db(): PrismaClient {
  if (cliente) return cliente;
  if (global.__freirePrisma) return (cliente = global.__freirePrisma);
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  cliente = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 5 }) });
  if (process.env.NODE_ENV !== 'production') global.__freirePrisma = cliente; // evita fugas con el recargado en caliente
  return cliente;
}

export type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

/**
 * Ejecuta fn con el usuario de la sesión fijado para RLS (app.usuario_id, solo esta transacción).
 * El rol lo lee Postgres de la tabla "user": el cliente no puede subirse de rol.
 */
export async function conUsuario<T>(usuarioId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${usuarioId}, true)`;
    return fn(tx);
  }, { timeout: 15_000 });
}
