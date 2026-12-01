import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarCorreo } from '../lib/correo.ts';
import { puede, ROLES } from '../lib/permisos.ts';
import { filtroVisibles } from '../lib/servidor/repositorio.ts';
import { hashClave, verificarClave } from '../lib/servidor/clave.ts';

test('solo DIRECTIVO crea estudiantes, edita configuración y gestiona usuarios', () => {
  for (const rol of ROLES) {
    const esDir = rol === 'DIRECTIVO';
    assert.equal(puede(rol, 'estudiantes:crear'), esDir, rol);
    assert.equal(puede(rol, 'configuracion:editar'), esDir, rol);
    assert.equal(puede(rol, 'usuarios:gestionar'), esDir, rol);
    assert.equal(puede(rol, 'estudiantes:ver'), true, rol);
  }
});

test('filtro por relación según el rol', () => {
  const u = (rol: (typeof ROLES)[number]) => ({ id: 'u1', nombre: '', email: '', rol });
  assert.deepEqual(filtroVisibles(u('DIRECTIVO')), {});
  assert.deepEqual(filtroVisibles(u('DOCENTE')), { curso: { docentes: { some: { docenteId: 'u1' } } } });
  assert.deepEqual(filtroVisibles(u('ACUDIENTE')), { acudientes: { some: { acudienteId: 'u1' } } });
  assert.deepEqual(filtroVisibles(u('ESTUDIANTE')), { usuarioId: 'u1' });
});

test('correo: minúsculas y dominio en Punycode', () => {
  assert.equal(normalizarCorreo('  Ana@Freire.TEST '), 'ana@freire.test');
  assert.equal(normalizarCorreo('ana@ñandú.co'), 'ana@xn--and-6ma2c.co');
  assert.equal(normalizarCorreo('sin-arroba'), null);
  assert.equal(normalizarCorreo('ana@'), null);
  assert.equal(normalizarCorreo('ana@localhost'), null);
});

test('contraseñas con Argon2id', async () => {
  const h = await hashClave('clave-de-prueba-123');
  assert.ok(h.startsWith('$argon2id$v=19$m=19456,t=2,p=1$'), h.slice(0, 40));
  assert.equal(await verificarClave(h, 'clave-de-prueba-123'), true);
  assert.equal(await verificarClave(h, 'otra-clave-123'), false);
  assert.equal(await verificarClave('$2b$10$hashbcrypt', 'x'), false);
});
