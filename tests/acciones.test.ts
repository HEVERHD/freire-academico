import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ActividadSchema, NotaSchema, PeriodosSchema } from '../lib/esquemas.ts';
import { ErrorUsuario, ejecutar, type DepsAccion } from '../lib/servidor/acciones-core.ts';
import type { Rol, Usuario } from '../lib/permisos.ts';
import { resumir } from '../lib/resumen.ts';

/* Envoltura de las server actions: 401 / 429 / 403 / 400 / errores sin detalle interno. */

const usuario = (rol: Rol): Usuario => ({ id: `u-${rol}`, nombre: rol, email: `${rol}@freire.test`, rol });
const deps = (u: Usuario | null, extra: Partial<DepsAccion> = {}): DepsAccion => ({ usuario: async () => u, limite: () => true, ...extra });
const NOTA = { actividadId: crypto.randomUUID(), estudianteId: crypto.randomUUID(), valor: 4.5 };

test('401 sin sesión, sin ejecutar nada', async () => {
  let llamado = false;
  const r = await ejecutar(deps(null), 'notas:editar', NotaSchema, NOTA, async () => { llamado = true; });
  assert.deepEqual([r.ok, !r.ok && r.codigo, llamado], [false, 401, false]);
});

test('429 cuando se pasa el límite', async () => {
  const r = await ejecutar(deps(usuario('DOCENTE'), { limite: () => false }), 'notas:editar', NotaSchema, NOTA, async () => 1);
  assert.equal(!r.ok && r.codigo, 429);
});

for (const rol of ['ACUDIENTE', 'ESTUDIANTE'] as const) {
  test(`403: ${rol} no puede editar notas`, async () => {
    let llamado = false;
    const r = await ejecutar(deps(usuario(rol)), 'notas:editar', NotaSchema, NOTA, async () => { llamado = true; });
    assert.deepEqual([!r.ok && r.codigo, llamado], [403, false]);
  });
}

for (const rol of ['DOCENTE', 'ACUDIENTE', 'ESTUDIANTE'] as const) {
  test(`403: ${rol} no puede tocar la configuración`, async () => {
    const r = await ejecutar(deps(usuario(rol)), 'configuracion:editar', PeriodosSchema, { periodos: [{ numero: 1, nombre: 'P1', peso: 100 }] }, async () => 1);
    assert.equal(!r.ok && r.codigo, 403);
  });
}

test('400 con datos inválidos o campos de más', async () => {
  const r1 = await ejecutar(deps(usuario('DOCENTE')), 'notas:editar', NotaSchema, { ...NOTA, actividadId: '1; DROP TABLE nota' }, async () => 1);
  assert.equal(!r1.ok && r1.codigo, 400);
  const r2 = await ejecutar(deps(usuario('DOCENTE')), 'notas:editar', NotaSchema, { ...NOTA, docenteId: 'otro' }, async () => 1);
  assert.equal(!r2.ok && r2.codigo, 400);
  const r3 = await ejecutar(deps(usuario('DOCENTE')), 'notas:editar', ActividadSchema, { cursoId: NOTA.actividadId, materiaId: NOTA.actividadId, periodoId: NOTA.actividadId, nombre: 'Quiz', peso: 150, fecha: '2026-09-01' }, async () => 1);
  assert.ok(!r3.ok && r3.campos?.peso);
});

test('ErrorUsuario se muestra; cualquier otro error se oculta', async () => {
  const r1 = await ejecutar(deps(usuario('DOCENTE')), 'notas:editar', NotaSchema, NOTA, async () => { throw new ErrorUsuario('El periodo está cerrado.', 409); });
  assert.deepEqual(!r1.ok && [r1.codigo, r1.error], [409, 'El periodo está cerrado.']);
  let registrado = '';
  const r2 = await ejecutar(deps(usuario('DOCENTE'), { registrar: (a) => { registrado = a; } }), 'notas:editar', NotaSchema, NOTA, async () => {
    throw new Error('new row violates row-level security policy for table "nota" (host 10.0.0.5)');
  });
  assert.ok(!r2.ok && r2.codigo === 500 && !r2.error.includes('row-level') && !r2.error.includes('10.0.0.5'));
  assert.equal(registrado, 'notas:editar');
});

test('200 cuando todo está bien', async () => {
  const r = await ejecutar(deps(usuario('DOCENTE')), 'notas:editar', NotaSchema, { ...NOTA, valor: '4.5' }, async (_u, d) => d.valor);
  assert.deepEqual(r, { ok: true, datos: 4.5 });
});

/* Armado de calificaciones */
test('resumir: notas por materia y periodo, acumulado y promedio general', () => {
  const periodos = [
    { id: 'p1', numero: 1, nombre: 'P1', peso: 50, cerrado: true },
    { id: 'p2', numero: 2, nombre: 'P2', peso: 50, cerrado: false },
  ];
  const actividades = [
    { id: 'a1', cursoId: 'c', materiaId: 'mat', periodoId: 'p1', peso: 50 },
    { id: 'a2', cursoId: 'c', materiaId: 'mat', periodoId: 'p1', peso: 50 },
    { id: 'a3', cursoId: 'c', materiaId: 'mat', periodoId: 'p2', peso: 100 },
    { id: 'a4', cursoId: 'c', materiaId: 'esp', periodoId: 'p1', peso: 100 },
  ];
  const notas = [
    { actividadId: 'a1', estudianteId: 'e', valor: 4 },
    { actividadId: 'a2', estudianteId: 'e', valor: 3 },
    { actividadId: 'a3', estudianteId: 'e', valor: 5 },
    { actividadId: 'a4', estudianteId: 'e', valor: 2 },
  ];
  const r = resumir({ estudiantes: [{ id: 'e', cursoId: 'c' }, { id: 'sin', cursoId: null }], actividades, notas, periodos, materias: [{ id: 'mat', nombre: 'Matemáticas' }, { id: 'esp', nombre: 'Español' }] }).get('e')!;
  const mat = r.materias.find((m) => m.materiaId === 'mat')!;
  assert.deepEqual(mat.periodos, { p1: 3.5, p2: 5 });
  assert.equal(mat.final, 4.25);
  const esp = r.materias.find((m) => m.materiaId === 'esp')!;
  assert.deepEqual([esp.periodos.p2, esp.final], [null, 2]); // sin notas en P2: acumulado = P1
  assert.equal(r.general, (4.25 + 2) / 2);
  assert.deepEqual(r.materias.map((m) => m.materia), ['Español', 'Matemáticas']);
});
