/**
 * Datos de prueba FICTICIOS para desarrollo local (nunca datos reales de estudiantes).
 *
 *   npm run db:semilla
 *
 * Crea la configuración del colegio, 2 cursos, 6 usuarios (uno o dos por rol) y 4 estudiantes.
 * Todos los usuarios usan la contraseña SEMILLA_CLAVE de .env (no se imprime).
 * Usa el rol dueño; como el RLS está forzado también para él, primero fija al directivo como usuario.
 */
import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client.ts';
import { hashClave } from '../lib/servidor/clave.ts';

process.loadEnvFile('.env');
const url = process.env.MIGRACIONES_DATABASE_URL;
const clave = process.env.SEMILLA_CLAVE;
if (!url || !clave || clave.length < 10) {
  console.error('Faltan MIGRACIONES_DATABASE_URL o SEMILLA_CLAVE (mín. 10 caracteres) en .env.');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production') {
  console.error('La semilla es solo para desarrollo.');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

if (await db.user.findUnique({ where: { email: 'directivo@freire.test' } })) {
  console.log('La semilla ya se aplicó (existe directivo@freire.test). Nada que hacer.');
  await db.$disconnect();
  process.exit(0);
}

const hash = await hashClave(clave);
const USUARIOS = [
  { clave: 'directivo', email: 'directivo@freire.test', name: 'Dirección (prueba)', rol: 'DIRECTIVO' },
  { clave: 'docente1', email: 'docente1@freire.test', name: 'Docente Matemáticas (prueba)', rol: 'DOCENTE' },
  { clave: 'docente2', email: 'docente2@freire.test', name: 'Docente Español (prueba)', rol: 'DOCENTE' },
  { clave: 'acudiente1', email: 'acudiente1@freire.test', name: 'Acudiente Uno (prueba)', rol: 'ACUDIENTE' },
  { clave: 'acudiente2', email: 'acudiente2@freire.test', name: 'Acudiente Dos (prueba)', rol: 'ACUDIENTE' },
  { clave: 'estudiante1', email: 'estudiante1@freire.test', name: 'Valentina Ríos (prueba)', rol: 'ESTUDIANTE' },
] as const;

const ids: Record<(typeof USUARIOS)[number]['clave'], string> = Object.fromEntries(
  USUARIOS.map((u) => [u.clave, crypto.randomUUID()]),
) as never;

// Usuarios y cuentas (tablas de Better Auth, sin RLS). Cuenta "credential" con hash Argon2id.
for (const u of USUARIOS) {
  const id = ids[u.clave];
  await db.user.create({ data: { id, email: u.email, name: u.name, rol: u.rol, emailVerified: true } });
  await db.account.create({ data: { id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password: hash } });
}

await db.$transaction(async (tx) => {
  await tx.$executeRaw`SELECT set_config('app.usuario_id', ${ids.directivo}, true)`;
  await tx.configuracion.create({
    data: { id: 1, nombreColegio: 'Centro de Enseñanza Freire', notaMinima: 1, notaMaxima: 5, notaAprobatoria: 3, periodos: 4, prefijoCodigo: 'EST' },
  });
  const anio = 2026;
  const c6 = await tx.curso.create({ data: { nombre: '6° A', grado: 6, anio } });
  const c7 = await tx.curso.create({ data: { nombre: '7° B', grado: 7, anio } });
  await tx.docenteCurso.createMany({
    data: [
      { docenteId: ids.docente1, cursoId: c6.id, materia: 'Matemáticas' },
      { docenteId: ids.docente2, cursoId: c7.id, materia: 'Español' },
    ],
  });
  const codigo = async () => {
    const [{ n }] = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('estudiante_codigo_seq') AS n`;
    return `EST-${anio}-${String(n).padStart(4, '0')}`;
  };
  const valentina = await tx.estudiante.create({ data: { codigo: await codigo(), nombres: 'Valentina', apellidos: 'Ríos', cursoId: c6.id, usuarioId: ids.estudiante1 } });
  await tx.estudiante.create({ data: { codigo: await codigo(), nombres: 'Brayan', apellidos: 'Gómez', cursoId: c6.id } });
  const camila = await tx.estudiante.create({ data: { codigo: await codigo(), nombres: 'Camila', apellidos: 'Torres', cursoId: c7.id } });
  await tx.estudiante.create({ data: { codigo: await codigo(), nombres: 'Daniel', apellidos: 'Pérez', cursoId: c7.id } });
  await tx.acudienteEstudiante.createMany({
    data: [
      { acudienteId: ids.acudiente1, estudianteId: valentina.id, parentesco: 'Madre' },
      { acudienteId: ids.acudiente2, estudianteId: camila.id, parentesco: 'Padre' },
    ],
  });
});

await db.$disconnect();
console.log('Semilla aplicada. Usuarios de prueba (contraseña = SEMILLA_CLAVE de .env):');
for (const u of USUARIOS) console.log(`  ${u.rol.padEnd(10)} ${u.email}`);
