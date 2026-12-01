/**
 * Pruebas de aislamiento RLS contra Postgres real (base freire_test), con el MISMO rol que usa la app.
 * Se ejecutan solo si existen en .env:
 *   TEST_MIGRACIONES_DATABASE_URL  rol dueño (prepara y limpia datos)
 *   TEST_DATABASE_URL              rol freire_app
 * con las migraciones aplicadas (npm run db:migrar:test) y Postgres corriendo (npm run db:local).
 *
 * Escenario: 2 cursos (C6, C7), 2 materias (MAT, ESP), 2 docentes, 2 familias, 1 estudiante con cuenta,
 * 1 usuario desactivado, un periodo abierto y uno cerrado.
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
  doc1: `doc1-${sufijo}`, // MAT en C6
  doc2: `doc2-${sufijo}`, // ESP en C6 y C7
  acu1: `acu1-${sufijo}`, // de E.a (C6)
  acu2: `acu2-${sufijo}`, // de E.c (C7)
  est1: `est1-${sufijo}`, // cuenta de E.a
  inactivo: `ina-${sufijo}`,
};
const E = { a: crypto.randomUUID(), b: crypto.randomUUID(), c: crypto.randomUUID() };
const C = { c6: crypto.randomUUID(), c7: crypto.randomUUID() };
const M = { mat: crypto.randomUUID(), esp: crypto.randomUUID() };
const P = { abierto: crypto.randomUUID(), cerrado: crypto.randomUUID() };
const A = { matC6: crypto.randomUUID(), espC6: crypto.randomUUID(), espC7: crypto.randomUUID(), matC6Cerrado: crypto.randomUUID() };
const O = { visible: crypto.randomUUID(), interna: crypto.randomUUID() };
let configCreada = false;
let dueno: PrismaClient;
let app: PrismaClient;

const como = <T>(usuarioId: string, fn: (tx: Tx) => Promise<T>) =>
  app.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${usuarioId}, true)`;
    return fn(tx);
  });
const comoDueno = <T>(usuarioId: string, fn: (tx: Tx) => Promise<T>) =>
  dueno.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${usuarioId}, true)`;
    return fn(tx);
  });
const idsVisibles = (usuarioId: string) =>
  como(usuarioId, async (tx) => (await tx.estudiante.findMany({ where: { id: { in: Object.values(E) } }, select: { id: true } })).map((e) => e.id).sort());
const nota = (actividadId: string, estudianteId: string, valor = 4) => ({ actividadId, estudianteId, valor });

before(async () => {
  if (omitir) return;
  dueno = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlDueno! }) });
  app = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlApp! }) });
  const roles = { dir: 'DIRECTIVO', doc1: 'DOCENTE', doc2: 'DOCENTE', acu1: 'ACUDIENTE', acu2: 'ACUDIENTE', est1: 'ESTUDIANTE', inactivo: 'DIRECTIVO' } as const;
  for (const [k, id] of Object.entries(U)) {
    await dueno.user.create({ data: { id, name: k, email: `${id}@prueba.test`, rol: roles[k as keyof typeof U], activo: k !== 'inactivo' } });
  }
  await comoDueno(U.dir, async (tx) => {
    if (!(await tx.configuracion.findUnique({ where: { id: 1 } }))) {
      await tx.configuracion.create({ data: { id: 1, nombreColegio: 'Prueba', anioLectivo: 2026, notaMinima: 1, notaMaxima: 5, notaAprobatoria: 3, decimales: 1 } });
      configCreada = true;
    }
    await tx.curso.createMany({ data: [{ id: C.c6, nombre: `6A-${sufijo}`, grado: 6, anio: 2026 }, { id: C.c7, nombre: `7B-${sufijo}`, grado: 7, anio: 2026 }] });
    await tx.materia.createMany({ data: [{ id: M.mat, nombre: `Mat-${sufijo}` }, { id: M.esp, nombre: `Esp-${sufijo}` }] });
    await tx.periodo.createMany({ data: [{ id: P.abierto, numero: 900 + Math.floor(Math.random() * 50), nombre: 'Abierto', peso: 50 }, { id: P.cerrado, numero: 950 + Math.floor(Math.random() * 49), nombre: 'Cerrado', peso: 50, cerrado: true }] });
    await tx.docenteCurso.createMany({
      data: [
        { docenteId: U.doc1, cursoId: C.c6, materiaId: M.mat },
        { docenteId: U.doc2, cursoId: C.c6, materiaId: M.esp },
        { docenteId: U.doc2, cursoId: C.c7, materiaId: M.esp },
      ],
    });
    await tx.estudiante.createMany({
      data: [
        { id: E.a, codigo: `T-${sufijo}-1`, nombres: 'A', apellidos: 'A', cursoId: C.c6, usuarioId: U.est1 },
        { id: E.b, codigo: `T-${sufijo}-2`, nombres: 'B', apellidos: 'B', cursoId: C.c6 },
        { id: E.c, codigo: `T-${sufijo}-3`, nombres: 'C', apellidos: 'C', cursoId: C.c7 },
      ],
    });
    await tx.acudienteEstudiante.createMany({ data: [{ acudienteId: U.acu1, estudianteId: E.a, parentesco: 'Madre' }, { acudienteId: U.acu2, estudianteId: E.c, parentesco: 'Padre' }] });
    const fecha = new Date('2026-09-01');
    await tx.actividad.createMany({
      data: [
        { id: A.matC6, cursoId: C.c6, materiaId: M.mat, periodoId: P.abierto, nombre: 'Taller', peso: 50, fecha },
        { id: A.espC6, cursoId: C.c6, materiaId: M.esp, periodoId: P.abierto, nombre: 'Lectura', peso: 50, fecha },
        { id: A.espC7, cursoId: C.c7, materiaId: M.esp, periodoId: P.abierto, nombre: 'Lectura', peso: 50, fecha },
        { id: A.matC6Cerrado, cursoId: C.c6, materiaId: M.mat, periodoId: P.cerrado, nombre: 'Examen', peso: 50, fecha },
      ],
    });
    await tx.nota.createMany({ data: [nota(A.matC6, E.a, 4.5), nota(A.matC6, E.b, 3), nota(A.espC6, E.a, 4), nota(A.espC7, E.c, 3.5), nota(A.matC6Cerrado, E.a, 4)] });
  });
  // Observaciones, cada una creada como su autor (lo exige el RLS)
  await comoDueno(U.doc1, (tx) => tx.observacion.create({ data: { id: O.visible, estudianteId: E.a, autorId: U.doc1, tipo: 'FELICITACION', texto: 'Muy bien', visibleAcudiente: true } }));
  await comoDueno(U.doc1, (tx) => tx.observacion.create({ data: { id: O.interna, estudianteId: E.a, autorId: U.doc1, tipo: 'SEGUIMIENTO', texto: 'Nota interna', visibleAcudiente: false } }));
});

after(async () => {
  if (omitir) return;
  await comoDueno(U.dir, async (tx) => {
    await tx.estudiante.deleteMany({ where: { id: { in: Object.values(E) } } });
    await tx.curso.deleteMany({ where: { id: { in: Object.values(C) } } }); // cascada: actividades, notas, asignaciones
    await tx.materia.deleteMany({ where: { id: { in: Object.values(M) } } });
    await tx.periodo.deleteMany({ where: { id: { in: Object.values(P) } } });
    if (configCreada) await tx.configuracion.deleteMany({ where: { id: 1 } });
  });
  await dueno.user.deleteMany({ where: { id: { in: Object.values(U) } } });
  await Promise.all([dueno.$disconnect(), app.$disconnect()]);
});

/* ---------- Estudiantes ---------- */

test('sin usuario fijado no se ve nada', { skip: omitir }, async () => {
  assert.equal(await app.estudiante.count({ where: { id: { in: Object.values(E) } } }), 0);
  assert.equal(await app.nota.count({ where: { estudianteId: { in: Object.values(E) } } }), 0);
  assert.equal(await app.observacion.count({ where: { estudianteId: { in: Object.values(E) } } }), 0);
});

test('cada rol ve solo los estudiantes que le corresponden', { skip: omitir }, async () => {
  assert.deepEqual(await idsVisibles(U.dir), Object.values(E).sort());
  assert.deepEqual(await idsVisibles(U.doc1), [E.a, E.b].sort());
  assert.deepEqual(await idsVisibles(U.doc2), Object.values(E).sort());
  assert.deepEqual(await idsVisibles(U.acu1), [E.a]);
  assert.deepEqual(await idsVisibles(U.acu2), [E.c]);
  assert.deepEqual(await idsVisibles(U.est1), [E.a]);
  assert.deepEqual(await idsVisibles(U.inactivo), []);
  assert.deepEqual(await idsVisibles('no-existe'), []);
});

test('solo el directivo crea, edita o borra estudiantes', { skip: omitir }, async () => {
  for (const u of [U.doc1, U.acu1, U.est1]) {
    await assert.rejects(como(u, (tx) => tx.estudiante.create({ data: { codigo: `X-${u}`, nombres: 'X', apellidos: 'X', cursoId: C.c6 } })), u);
    assert.equal((await como(u, (tx) => tx.estudiante.updateMany({ where: { id: { in: Object.values(E) } }, data: { nombres: 'Hackeado' } }))).count, 0, u);
    assert.equal((await como(u, (tx) => tx.estudiante.deleteMany({ where: { id: { in: Object.values(E) } } }))).count, 0, u);
  }
});

/* ---------- Notas ---------- */

const notasVisibles = (u: string) =>
  como(u, async (tx) => (await tx.nota.findMany({ where: { estudianteId: { in: Object.values(E) } }, select: { actividadId: true, estudianteId: true } })).map((n) => `${n.actividadId}|${n.estudianteId}`).sort());

test('docente solo ve las notas de las materias que dicta', { skip: omitir }, async () => {
  assert.deepEqual(await notasVisibles(U.doc1), [`${A.matC6}|${E.a}`, `${A.matC6}|${E.b}`, `${A.matC6Cerrado}|${E.a}`].sort());
  assert.deepEqual(await notasVisibles(U.doc2), [`${A.espC6}|${E.a}`, `${A.espC7}|${E.c}`].sort());
});

test('acudiente y estudiante solo ven las notas de su estudiante', { skip: omitir }, async () => {
  const deA = [`${A.matC6}|${E.a}`, `${A.espC6}|${E.a}`, `${A.matC6Cerrado}|${E.a}`].sort();
  assert.deepEqual(await notasVisibles(U.acu1), deA);
  assert.deepEqual(await notasVisibles(U.est1), deA);
  assert.deepEqual(await notasVisibles(U.acu2), [`${A.espC7}|${E.c}`]);
});

test('el docente califica su materia con el periodo abierto', { skip: omitir }, async () => {
  await como(U.doc1, (tx) => tx.nota.update({ where: { actividadId_estudianteId: { actividadId: A.matC6, estudianteId: E.b } }, data: { valor: 3.5 } }));
  const n = await como(U.dir, (tx) => tx.nota.findUnique({ where: { actividadId_estudianteId: { actividadId: A.matC6, estudianteId: E.b } } }));
  assert.equal(Number(n?.valor), 3.5);
});

test('el docente NO puede calificar una materia que no dicta', { skip: omitir }, async () => {
  await assert.rejects(como(U.doc1, (tx) => tx.nota.create({ data: nota(A.espC6, E.b) })));
  const r = await como(U.doc1, (tx) => tx.nota.updateMany({ where: { actividadId: A.espC6 }, data: { valor: 1 } }));
  assert.equal(r.count, 0);
});

test('el docente NO puede cambiar notas de un periodo cerrado', { skip: omitir }, async () => {
  const r = await como(U.doc1, (tx) => tx.nota.updateMany({ where: { actividadId: A.matC6Cerrado }, data: { valor: 1 } }));
  assert.equal(r.count, 0);
  await assert.rejects(como(U.doc1, (tx) => tx.nota.create({ data: nota(A.matC6Cerrado, E.b) })));
  await assert.rejects(como(U.doc1, (tx) => tx.actividad.create({ data: { cursoId: C.c6, materiaId: M.mat, periodoId: P.cerrado, nombre: 'X', peso: 10, fecha: new Date() } })));
  // El directivo sí puede corregir un periodo cerrado
  const d = await como(U.dir, (tx) => tx.nota.updateMany({ where: { actividadId: A.matC6Cerrado, estudianteId: E.a }, data: { valor: 4.2 } }));
  assert.equal(d.count, 1);
});

test('no se puede poner nota a un estudiante de otro curso', { skip: omitir }, async () => {
  // doc2 dicta ESP en C6, pero E.c es de C7
  await assert.rejects(como(U.doc2, (tx) => tx.nota.create({ data: nota(A.espC6, E.c) })));
});

test('acudiente y estudiante no pueden escribir notas ni actividades', { skip: omitir }, async () => {
  for (const u of [U.acu1, U.est1]) {
    await assert.rejects(como(u, (tx) => tx.nota.create({ data: nota(A.matC6, E.b) })), u);
    assert.equal((await como(u, (tx) => tx.nota.updateMany({ where: { estudianteId: E.a }, data: { valor: 5 } }))).count, 0, u);
    await assert.rejects(como(u, (tx) => tx.actividad.create({ data: { cursoId: C.c6, materiaId: M.mat, periodoId: P.abierto, nombre: 'X', peso: 10, fecha: new Date() } })), u);
  }
});

test('la base rechaza notas fuera de la escala, incluso al directivo', { skip: omitir }, async () => {
  await assert.rejects(como(U.dir, (tx) => tx.nota.update({ where: { actividadId_estudianteId: { actividadId: A.matC6, estudianteId: E.a } }, data: { valor: 7 } })));
  await assert.rejects(como(U.dir, (tx) => tx.nota.update({ where: { actividadId_estudianteId: { actividadId: A.matC6, estudianteId: E.a } }, data: { valor: 0.5 } })));
});

/* ---------- Observaciones ---------- */

test('el acudiente solo ve las observaciones visibles de su estudiante', { skip: omitir }, async () => {
  const ids = async (u: string) => (await como(u, (tx) => tx.observacion.findMany({ where: { id: { in: Object.values(O) } }, select: { id: true } }))).map((o) => o.id).sort();
  assert.deepEqual(await ids(U.acu1), [O.visible]);
  assert.deepEqual(await ids(U.est1), [O.visible]);
  assert.deepEqual(await ids(U.acu2), []);
  assert.deepEqual(await ids(U.doc1), Object.values(O).sort());
  assert.deepEqual(await ids(U.dir), Object.values(O).sort());
});

test('nadie puede firmar una observación a nombre de otro ni escribir sobre estudiantes ajenos', { skip: omitir }, async () => {
  await assert.rejects(como(U.doc1, (tx) => tx.observacion.create({ data: { estudianteId: E.a, autorId: U.doc2, tipo: 'SEGUIMIENTO', texto: 'x' } })));
  await assert.rejects(como(U.doc1, (tx) => tx.observacion.create({ data: { estudianteId: E.c, autorId: U.doc1, tipo: 'SEGUIMIENTO', texto: 'x' } })));
  await assert.rejects(como(U.acu1, (tx) => tx.observacion.create({ data: { estudianteId: E.a, autorId: U.acu1, tipo: 'FELICITACION', texto: 'x' } })));
  assert.equal((await como(U.doc2, (tx) => tx.observacion.deleteMany({ where: { id: { in: Object.values(O) } } }))).count, 0);
});

/* ---------- Asistencia ---------- */

const hoy = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }) + 'T00:00:00Z');

test('asistencia: el docente registra en sus cursos; nadie la ve fuera de su alcance', { skip: omitir }, async () => {
  await como(U.doc1, (tx) => tx.asistencia.create({ data: { estudianteId: E.a, fecha: hoy, estado: 'AUSENTE', registradoPor: U.doc1 } }));
  // doc1 no tiene clases en C7
  await assert.rejects(como(U.doc1, (tx) => tx.asistencia.create({ data: { estudianteId: E.c, fecha: hoy, estado: 'PRESENTE' } })));
  const ve = async (u: string) => (await como(u, (tx) => tx.asistencia.findMany({ where: { estudianteId: { in: Object.values(E) } }, select: { estudianteId: true } }))).map((r) => r.estudianteId);
  assert.deepEqual(await ve(U.acu1), [E.a]);
  assert.deepEqual(await ve(U.est1), [E.a]);
  assert.deepEqual(await ve(U.acu2), []);
});

test('asistencia: acudiente y estudiante no la modifican; no se registran fechas futuras', { skip: omitir }, async () => {
  for (const u of [U.acu1, U.est1]) {
    assert.equal((await como(u, (tx) => tx.asistencia.updateMany({ where: { estudianteId: E.a }, data: { estado: 'PRESENTE' } }))).count, 0, u);
    await assert.rejects(como(u, (tx) => tx.asistencia.create({ data: { estudianteId: E.a, fecha: new Date('2026-01-15'), estado: 'PRESENTE' } })), u);
  }
  const futuro = new Date(hoy);
  futuro.setUTCDate(futuro.getUTCDate() + 10);
  await assert.rejects(como(U.dir, (tx) => tx.asistencia.create({ data: { estudianteId: E.b, fecha: futuro, estado: 'PRESENTE' } })));
});

/* ---------- Catálogos y rol de la app ---------- */

test('solo el directivo cambia periodos, niveles y materias', { skip: omitir }, async () => {
  for (const u of [U.doc1, U.acu1]) {
    assert.equal((await como(u, (tx) => tx.periodo.updateMany({ where: { id: P.cerrado }, data: { cerrado: false } }))).count, 0, u);
    await assert.rejects(como(u, (tx) => tx.materia.create({ data: { nombre: `Intrusa-${u}` } })), u);
  }
  const p = await como(U.doc1, (tx) => tx.periodo.findUnique({ where: { id: P.cerrado } }));
  assert.equal(p?.cerrado, true);
});

test('el rol de la app no puede saltarse el RLS ni hacer DDL', { skip: omitir }, async () => {
  const [r] = await app.$queryRaw<{ rolbypassrls: boolean; rolsuper: boolean; crea: boolean }[]>`
    SELECT rolbypassrls, rolsuper, has_schema_privilege(current_user, 'public', 'CREATE') AS crea
    FROM pg_roles WHERE rolname = current_user`;
  assert.deepEqual(r, { rolbypassrls: false, rolsuper: false, crea: false });
  await assert.rejects(app.$executeRawUnsafe('CREATE TABLE intruso (id int)'));
  await assert.rejects(app.$executeRawUnsafe('ALTER TABLE nota DISABLE ROW LEVEL SECURITY'));
  await assert.rejects(app.$executeRawUnsafe('DROP TRIGGER nota_en_escala ON nota'));
});
