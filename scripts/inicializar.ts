/**
 * Arranque de una base NUEVA (producción): configuración del colegio con valores por defecto
 * y la PRIMERA cuenta de directivo. Todo lo demás se hace luego desde la app.
 *
 *   $env:ARCHIVO_ENV = ".env.produccion"
 *   npm run db:inicializar -- --nombre "Nombre del directivo" --correo "correo@colegio.edu.co"
 *
 * - Usa MIGRACIONES_DATABASE_URL (rol dueño). Correr después de migrar y de db:rol-app.
 * - Crea el directivo con una contraseña TEMPORAL que se muestra una sola vez en la terminal;
 *   la app le obliga a cambiarla en el primer ingreso. No se guarda en ningún archivo.
 * - Si la base ya tiene configuración, no hace nada.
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
const { values } = parseArgs({ options: { nombre: { type: 'string' }, correo: { type: 'string' }, colegio: { type: 'string' } } });
const nombre = values.nombre?.trim() ?? '';
const correo = normalizarCorreo(values.correo ?? '');
if (nombre.length < 3 || !correo) {
  console.error('Uso: npm run db:inicializar -- --nombre "Nombre del directivo" --correo "correo@colegio.edu.co"');
  process.exit(1);
}
const url = (process.env.MIGRACIONES_DATABASE_URL ?? '').replace(/^"|"$/g, '');
if (!url) {
  console.error(`Falta MIGRACIONES_DATABASE_URL en ${ARCHIVO}.`);
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const anio = Number(new Date().toLocaleDateString('en-US', { timeZone: 'America/Bogota', year: 'numeric' }));

// ¿Ya inicializada? Si ya hay un directivo, no se toca nada (la tabla "user" no tiene RLS).
const [{ n }] = await db.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "user" WHERE "rol" = 'DIRECTIVO'`;
if (Number(n) > 0) {
  console.log('La base ya tiene al menos un directivo: no se hace nada. Crea más cuentas desde la app (Usuarios).');
  await db.$disconnect();
  process.exit(0);
}
if (await db.user.findUnique({ where: { email: correo } })) {
  console.error('Ya existe una cuenta con ese correo.');
  await db.$disconnect();
  process.exit(1);
}

const id = crypto.randomUUID();
const clave = claveTemporal();
await db.user.create({ data: { id, email: correo, name: nombre, rol: 'DIRECTIVO', emailVerified: false, debeCambiarClave: true } });
await db.account.create({ data: { id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password: await hashClave(clave) } });

await db.$transaction(async (tx) => {
  await tx.$executeRaw`SELECT set_config('app.usuario_id', ${id}, true)`;
  await tx.configuracion.create({
    data: {
      id: 1,
      nombreColegio: values.colegio?.trim() || 'Centro de Enseñanza Freire',
      lema: 'Enseñamos con pedagogía, calidad y profesionalismo',
      anioLectivo: anio,
      notaMinima: 1, notaMaxima: 5, notaAprobatoria: 3, decimales: 1, prefijoCodigo: 'EST',
    },
  });
  for (const numero of [1, 2, 3, 4]) await tx.periodo.create({ data: { numero, nombre: `Periodo ${numero}`, peso: 25 } });
  await tx.nivelDesempeno.createMany({
    data: [
      { nombre: 'Bajo', desde: 1, hasta: 2.9, orden: 1 },
      { nombre: 'Básico', desde: 3, hasta: 3.9, orden: 2 },
      { nombre: 'Alto', desde: 4, hasta: 4.5, orden: 3 },
      { nombre: 'Superior', desde: 4.6, hasta: 5, orden: 4 },
    ],
  });
  const materias: [string, string][] = [
    ['Matemáticas', 'Matemáticas'], ['Lengua Castellana', 'Humanidades'], ['Ciencias Naturales', 'Ciencias'],
    ['Ciencias Sociales', 'Ciencias'], ['Inglés', 'Humanidades'], ['Educación Artística', 'Artes'],
    ['Educación Física', 'Deportes'], ['Ética y Valores', 'Formación'], ['Tecnología e Informática', 'Tecnología'],
  ];
  await tx.materia.createMany({ data: materias.map(([nombre, area]) => ({ nombre, area })) });
});
await db.$disconnect();

console.log('\nBase inicializada: configuración (escala 1.0–5.0, 4 periodos de 25 %, niveles y materias por defecto).');
console.log('Todo eso se puede cambiar desde la app en Configuración.\n');
console.log('Primera cuenta de directivo:');
console.log(`  Correo:               ${correo}`);
console.log(`  Contraseña temporal:  ${clave}`);
console.log('\nSe muestra SOLO esta vez. Entrégala por un medio privado; al ingresar, la app pedirá cambiarla.');
