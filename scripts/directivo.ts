/**
 * Crea OTRA cuenta de directivo en una base ya inicializada (la primera la crea db:inicializar).
 * Normalmente se hace desde la app (Usuarios); esto sirve mientras la app no está publicada.
 *
 *   Git Bash:    ARCHIVO_ENV=.env.produccion npm run db:directivo -- --nombre "Nombre" --correo "correo@ejemplo.com"
 *   PowerShell:  $env:ARCHIVO_ENV = ".env.produccion"; npm run db:directivo -- --nombre "Nombre" --correo "correo@ejemplo.com"
 *
 * - Usa MIGRACIONES_DATABASE_URL (rol dueño) del archivo indicado en ARCHIVO_ENV.
 * - Contraseña TEMPORAL que se muestra una sola vez; la app obliga a cambiarla al primer ingreso.
 * - No hace nada si la base no está inicializada o si el correo ya tiene cuenta.
 */
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client.ts';
import { normalizarCorreo } from '../lib/correo.ts';
import { hashClave } from '../lib/servidor/clave.ts';
import { claveTemporal } from '../lib/servidor/usuarios.ts';

const ARCHIVO = process.env.ARCHIVO_ENV ?? '.env';
process.loadEnvFile(ARCHIVO);
const { values } = parseArgs({ options: { nombre: { type: 'string' }, correo: { type: 'string' } } });
const nombre = values.nombre?.trim().replace(/\s+/g, ' ') ?? '';
const correo = normalizarCorreo(values.correo ?? '');
if (nombre.length < 3 || nombre.length > 80 || !correo) {
  console.error('Uso: npm run db:directivo -- --nombre "Nombre completo" --correo "correo@ejemplo.com"');
  process.exit(1);
}
const url = (process.env.MIGRACIONES_DATABASE_URL ?? '').replace(/^"|"$/g, '');
if (!url) {
  console.error(`Falta MIGRACIONES_DATABASE_URL en ${ARCHIVO}.`);
  process.exit(1);
}
const host = new URL(url).hostname;
console.log(`Base: ${ARCHIVO} (${host.includes('.') ? host.split('.').slice(1).join('.') : host})`);

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  const [{ n }] = await db.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "user" WHERE "rol" = 'DIRECTIVO'`;
  if (Number(n) === 0) {
    console.error('La base no tiene directivos todavía: usa primero npm run db:inicializar.');
    process.exitCode = 1;
  } else if (await db.user.findUnique({ where: { email: correo } })) {
    console.error('Ya existe una cuenta con ese correo: no se hace nada.');
    process.exitCode = 1;
  } else {
    const id = crypto.randomUUID();
    const clave = claveTemporal();
    const hash = await hashClave(clave);
    await db.$transaction([
      db.user.create({ data: { id, email: correo, name: nombre, rol: 'DIRECTIVO', emailVerified: false, debeCambiarClave: true } }),
      db.account.create({ data: { id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password: hash } }),
    ]);
    console.log('\nCuenta de directivo creada:');
    console.log(`  Nombre:               ${nombre}`);
    console.log(`  Correo:               ${correo}`);
    console.log(`  Contraseña temporal:  ${clave}`);
    console.log('\nSe muestra SOLO esta vez. Al ingresar, la app pedirá cambiarla.');
  }
} finally {
  await db.$disconnect();
}
