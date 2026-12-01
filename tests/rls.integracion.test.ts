/**
 * Prueba de aislamiento RLS contra Postgres real (base freire_test), con el MISMO rol que usa la app.
 * Se ejecuta solo si existen en .env:
 *   TEST_MIGRACIONES_DATABASE_URL  rol dueño (prepara y limpia datos)
 *   TEST_DATABASE_URL              rol freire_app
 * con las migraciones aplicadas (npm run db:migrar:test) y Postgres corriendo (npm run db:local).
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client.ts';

try { process.loadEnvFile('.env'); } catch { /* sin .env */ }
const urlDueno = process.env.TEST_MIGRACIONES_DATABASE_URL;
const urlApp = process.env.TEST_DATABASE_URL;
const omitir = !urlDueno || !urlApp ? 'sin TEST_DATABASE_URL / TEST_MIGRACIONES_DATABASE_URL' : false;

type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
const sufijo = crypto.randomUUID().slice(0, 8);
const U = {
  dir: `dir-${sufijo}`,
  doc1: `doc1-${sufijo}`,
  doc2: `doc2-${sufijo}`,
  acu1: `acu1-${sufijo}`,
  acu2: `acu2-${sufijo}`,
  est1: `est1-${sufijo}`,
  inactivo: `ina-${sufijo}`,
};
const E = { a: crypto.randomUUID(), b: crypto.randomUUID(), c: crypto.randomUUID() };
const C = { c6: crypto.randomUUID(), c7: crypto.randomUUID() };
let dueno: PrismaClient;
let app: PrismaClient;

const como = <T>(usuarioId: string, fn: (tx: Tx) => Promise<T>) =>
  app.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${usuarioId}, true)`;
    return fn(tx);
  });
const idsVisibles = (usuarioId: string) =>
  como(usuarioId, async (tx) => (await tx.estudiante.findMany({ where: { id: { in: Object.values(E) } }, select: { id: true } })).map((e) => e.id).sort());

before(async () => {
  if (omitir) return;
  dueno = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlDueno! }) });
  app = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlApp! }) });
  const roles = { dir: 'DIRECTIVO', doc1: 'DOCENTE', doc2: 'DOCENTE', acu1: 'ACUDIENTE', acu2: 'ACUDIENTE', est1: 'ESTUDIANTE', inactivo: 'DIRECTIVO' } as const;
  for (const [k, id] of Object.entries(U)) {
    await dueno.user.create({ data: { id, name: k, email: `${id}@prueba.test`, rol: roles[k as keyof typeof U], activo: k !== 'inactivo' } });
  }
  await dueno.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${U.dir}, true)`;
    await tx.curso.createMany({ data: [{ id: C.c6, nombre: `6A-${sufijo}`, grado: 6, anio: 2026 }, { id: C.c7, nombre: `7B-${sufijo}`, grado: 7, anio: 2026 }] });
    await tx.docenteCurso.createMany({ data: [{ docenteId: U.doc1, cursoId: C.c6, materia: 'Mat' }, { docenteId: U.doc2, cursoId: C.c7, materia: 'Esp' }] });
    await tx.estudiante.createMany({
      data: [
        { id: E.a, codigo: `T-${sufijo}-1`, nombres: 'A', apellidos: 'A', cursoId: C.c6, usuarioId: U.est1 },
        { id: E.b, codigo: `T-${sufijo}-2`, nombres: 'B', apellidos: 'B', cursoId: C.c6 },
        { id: E.c, codigo: `T-${sufijo}-3`, nombres: 'C', apellidos: 'C', cursoId: C.c7 },
      ],
    });
    await tx.acudienteEstudiante.createMany({ data: [{ acudienteId: U.acu1, estudianteId: E.a, parentesco: 'Madre' }, { acudienteId: U.acu2, estudianteId: E.c, parentesco: 'Padre' }] });
  });
});

after(async () => {
  if (omitir) return;
  await dueno.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${U.dir}, true)`;
    await tx.estudiante.deleteMany({ where: { id: { in: Object.values(E) } } });
    await tx.curso.deleteMany({ where: { id: { in: Object.values(C) } } });
  });
  await dueno.user.deleteMany({ where: { id: { in: Object.values(U) } } });
  await Promise.all([dueno.$disconnect(), app.$disconnect()]);
});

test('sin usuario fijado no se ve nada', { skip: omitir }, async () => {
  assert.equal(await app.estudiante.count({ where: { id: { in: Object.values(E) } } }), 0);
  assert.equal(await app.curso.count({ where: { id: { in: Object.values(C) } } }), 0);
});

test('directivo ve a todos', { skip: omitir }, async () => {
  assert.deepEqual(await idsVisibles(U.dir), Object.values(E).sort());
});

test('docente ve solo a los estudiantes de los cursos que dicta', { skip: omitir }, async () => {
  assert.deepEqual(await idsVisibles(U.doc1), [E.a, E.b].sort());
  assert.deepEqual(await idsVisibles(U.doc2), [E.c]);
});

test('acudiente ve solo a sus estudiantes (dos familias)', { skip: omitir }, async () => {
  assert.deepEqual(await idsVisibles(U.acu1), [E.a]);
  assert.deepEqual(await idsVisibles(U.acu2), [E.c]);
});

test('estudiante se ve solo a sí mismo', { skip: omitir }, async () => {
  assert.deepEqual(await idsVisibles(U.est1), [E.a]);
});

test('acudiente solo ve el curso de su estudiante', { skip: omitir }, async () => {
  const cursos = await como(U.acu1, (tx) => tx.curso.findMany({ where: { id: { in: Object.values(C) } }, select: { id: true } }));
  assert.deepEqual(cursos.map((c) => c.id), [C.c6]);
});

test('usuario desactivado no ve nada aunque sea directivo', { skip: omitir }, async () => {
  assert.deepEqual(await idsVisibles(U.inactivo), []);
});

test('un id inventado no ve nada (no hay rol por defecto)', { skip: omitir }, async () => {
  assert.deepEqual(await idsVisibles('no-existe'), []);
});

test('solo el directivo escribe: docente/acudiente no pueden crear, editar ni borrar', { skip: omitir }, async () => {
  for (const u of [U.doc1, U.acu1, U.est1]) {
    await assert.rejects(como(u, (tx) => tx.estudiante.create({ data: { codigo: `X-${u}`, nombres: 'X', apellidos: 'X', cursoId: C.c6 } })), u);
    const ed = await como(u, (tx) => tx.estudiante.updateMany({ where: { id: { in: Object.values(E) } }, data: { nombres: 'Hackeado' } }));
    assert.equal(ed.count, 0, u);
    const bo = await como(u, (tx) => tx.estudiante.deleteMany({ where: { id: { in: Object.values(E) } } }));
    assert.equal(bo.count, 0, u);
    await assert.rejects(como(u, (tx) => tx.acudienteEstudiante.create({ data: { acudienteId: u, estudianteId: E.c, parentesco: 'x' } })), u);
  }
  const intacto = await como(U.dir, (tx) => tx.estudiante.findUnique({ where: { id: E.a }, select: { nombres: true } }));
  assert.equal(intacto?.nombres, 'A');
});

test('el rol de la app no puede saltarse el RLS ni hacer DDL', { skip: omitir }, async () => {
  const [r] = await app.$queryRaw<{ rolbypassrls: boolean; rolsuper: boolean; crea: boolean }[]>`
    SELECT rolbypassrls, rolsuper, has_schema_privilege(current_user, 'public', 'CREATE') AS crea
    FROM pg_roles WHERE rolname = current_user`;
  assert.deepEqual(r, { rolbypassrls: false, rolsuper: false, crea: false });
  await assert.rejects(app.$executeRawUnsafe('CREATE TABLE intruso (id int)'));
  await assert.rejects(app.$executeRawUnsafe('ALTER TABLE estudiante DISABLE ROW LEVEL SECURITY'));
});
