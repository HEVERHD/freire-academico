import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearLimitador, getEstudiante, getEstudiantes, postEstudiante, type DepsEstudiantes } from '../lib/servidor/api.ts';
import type { Rol, Usuario } from '../lib/permisos.ts';
import type { EstudianteVista } from '../lib/servidor/repositorio.ts';

/* Pruebas de la API sin base de datos: sesión, permisos por acción y por objeto, validación y límites. */

const ORIGEN = 'http://localhost:5260';
const E1 = '11111111-1111-4111-8111-111111111111'; // hijo del acudiente
const E2 = '22222222-2222-4222-8222-222222222222'; // de otra familia

const usuario = (rol: Rol, id = `u-${rol}`): Usuario => ({ id, nombre: rol, email: `${rol}@freire.test`, rol });
const vista = (id: string): EstudianteVista => ({ id, codigo: 'EST-2026-0001', nombres: 'N', apellidos: 'A', curso: '6° A' });

function deps(u: Usuario | null, extra: Partial<DepsEstudiantes> = {}): DepsEstudiantes {
  return {
    usuario: async () => u,
    limite: () => true,
    origenPublico: ORIGEN,
    // Simula el filtro por relación: el acudiente solo "ve" a E1.
    listar: async (x) => (x.rol === 'DIRECTIVO' ? [vista(E1), vista(E2)] : [vista(E1)]),
    obtener: async (x, id) => (x.rol === 'DIRECTIVO' || id === E1 ? vista(id) : null),
    crear: async () => vista(E1),
    ...extra,
  };
}

const get = (ruta: string) => new Request(`${ORIGEN}${ruta}`);
const post = (cuerpo: unknown, origen: string | null = ORIGEN) =>
  new Request(`${ORIGEN}/api/estudiantes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(origen ? { origin: origen } : {}) },
    body: JSON.stringify(cuerpo),
  });

test('401 sin sesión', async () => {
  const r = await getEstudiantes(get('/api/estudiantes'), deps(null));
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('content-type'), 'application/problem+json');
});

test('503 si falla la sesión, sin detalle interno', async () => {
  const r = await getEstudiantes(get('/api/estudiantes'), deps(null, { usuario: async () => { throw new Error('db caída: host x'); } }));
  assert.equal(r.status, 503);
  assert.ok(!(await r.text()).includes('host x'));
});

test('el acudiente solo recibe a su estudiante', async () => {
  const r = await getEstudiantes(get('/api/estudiantes'), deps(usuario('ACUDIENTE')));
  assert.equal(r.status, 200);
  const { estudiantes } = (await r.json()) as { estudiantes: EstudianteVista[] };
  assert.deepEqual(estudiantes.map((e) => e.id), [E1]);
});

test('404 al pedir un estudiante que no le corresponde (no revela que existe)', async () => {
  const r = await getEstudiante(get(`/api/estudiantes/${E2}`), E2, deps(usuario('ACUDIENTE')));
  assert.equal(r.status, 404);
  const ok = await getEstudiante(get(`/api/estudiantes/${E1}`), E1, deps(usuario('ACUDIENTE')));
  assert.equal(ok.status, 200);
});

test('400 con id que no es UUID', async () => {
  const r = await getEstudiante(get('/api/estudiantes/1 OR 1=1'), '1 OR 1=1', deps(usuario('DIRECTIVO')));
  assert.equal(r.status, 400);
});

for (const rol of ['DOCENTE', 'ACUDIENTE', 'ESTUDIANTE'] as const) {
  test(`403 si ${rol} intenta crear estudiantes`, async () => {
    let llamado = false;
    const r = await postEstudiante(post({ nombres: 'Ana', apellidos: 'Díaz' }), deps(usuario(rol), { crear: async () => { llamado = true; return vista(E1); } }));
    assert.equal(r.status, 403);
    assert.equal(llamado, false);
  });
}

test('201 cuando un directivo crea un estudiante', async () => {
  const r = await postEstudiante(post({ nombres: 'Ana', apellidos: 'Díaz' }), deps(usuario('DIRECTIVO')));
  assert.equal(r.status, 201);
});

test('403 si la escritura viene de otro origen (CSRF) o sin origen', async () => {
  assert.equal((await postEstudiante(post({ nombres: 'Ana', apellidos: 'Díaz' }, 'https://malo.example'), deps(usuario('DIRECTIVO')))).status, 403);
  assert.equal((await postEstudiante(post({ nombres: 'Ana', apellidos: 'Díaz' }, null), deps(usuario('DIRECTIVO')))).status, 403);
});

test('400 con campos inválidos o extra (el cliente no puede mandar el código)', async () => {
  const r1 = await postEstudiante(post({ nombres: 'A', apellidos: '' }), deps(usuario('DIRECTIVO')));
  assert.equal(r1.status, 400);
  const cuerpo = (await r1.json()) as { 'invalid-params': unknown[] };
  assert.ok(cuerpo['invalid-params'].length >= 2);
  const r2 = await postEstudiante(post({ nombres: 'Ana', apellidos: 'Díaz', codigo: 'EST-0000' }), deps(usuario('DIRECTIVO')));
  assert.equal(r2.status, 400);
});

test('415 si no es JSON', async () => {
  const req = new Request(`${ORIGEN}/api/estudiantes`, { method: 'POST', headers: { origin: ORIGEN, 'content-type': 'text/plain' }, body: 'x' });
  assert.equal((await postEstudiante(req, deps(usuario('DIRECTIVO')))).status, 415);
});

test('429 al pasar el límite, con Retry-After', async () => {
  const r = await getEstudiantes(get('/api/estudiantes'), deps(usuario('DOCENTE'), { limite: () => false }));
  assert.equal(r.status, 429);
  assert.equal(r.headers.get('retry-after'), '60');
});

test('el limitador corta en el máximo y se reinicia con la ventana', () => {
  let t = 0;
  const lim = crearLimitador(2, 1000, () => t);
  assert.deepEqual([lim('a'), lim('a'), lim('a')], [true, true, false]);
  assert.equal(lim('b'), true);
  t = 1001;
  assert.equal(lim('a'), true);
});
