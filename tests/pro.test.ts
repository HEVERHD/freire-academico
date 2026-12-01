import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumirAsistencia } from '../lib/asistencia.ts';
import { aCsv, nombreArchivo } from '../lib/csv.ts';
import { AsistenciaSchema, CambioClaveSchema, UsuarioNuevoSchema } from '../lib/esquemas.ts';
import { puede, ROLES, type Rol, type Usuario } from '../lib/permisos.ts';
import { ejecutar } from '../lib/servidor/acciones-core.ts';
import { exportarCurso, exportarPlanilla } from '../lib/servidor/exportar.ts';
import { claveTemporal } from '../lib/servidor/usuarios.ts';
import { credencialesDemo, modoDemo } from '../lib/servidor/demo.ts';
import { ComunicadoSchema } from '../lib/esquemas.ts';

const usuario = (rol: Rol, extra: Partial<Usuario> = {}): Usuario => ({ id: `u-${rol}`, nombre: rol, email: `${rol.toLowerCase()}@freire.test`, rol, ...extra });

/* ---------- Asistencia ---------- */

test('resumen de asistencia: tarde cuenta como asistió, excusa no', () => {
  const r = resumirAsistencia(['PRESENTE', 'PRESENTE', 'TARDE', 'AUSENTE', 'EXCUSA']);
  assert.deepEqual({ ...r, porcentaje: Math.round(r.porcentaje!) }, { dias: 5, presentes: 2, tardes: 1, ausencias: 1, excusas: 1, porcentaje: 60 });
  assert.equal(resumirAsistencia([]).porcentaje, null);
});

test('solo directivo y docente toman asistencia', () => {
  for (const rol of ROLES) assert.equal(puede(rol, 'asistencia:tomar'), rol === 'DIRECTIVO' || rol === 'DOCENTE', rol);
});

test('esquema de asistencia: estados válidos y lista acotada', () => {
  const base = { cursoId: crypto.randomUUID(), fecha: '2026-11-30' };
  assert.ok(AsistenciaSchema.safeParse({ ...base, registros: [{ estudianteId: crypto.randomUUID(), estado: 'TARDE' }] }).success);
  assert.ok(!AsistenciaSchema.safeParse({ ...base, registros: [{ estudianteId: crypto.randomUUID(), estado: 'VACACIONES' }] }).success);
  assert.ok(!AsistenciaSchema.safeParse({ ...base, registros: [] }).success);
  assert.ok(!AsistenciaSchema.safeParse({ ...base, fecha: '30/11/2026', registros: [{ estudianteId: crypto.randomUUID(), estado: 'PRESENTE' }] }).success);
});

/* ---------- Cuentas ---------- */

test('contraseña temporal: formato legible, larga y distinta cada vez', () => {
  const a = claveTemporal();
  const b = claveTemporal();
  assert.match(a, /^Freire-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.ok(a.length >= 10);
  assert.notEqual(a, b);
});

test('con contraseña temporal pendiente solo se permite cambiarla', async () => {
  const u = usuario('DIRECTIVO', { debeCambiarClave: true });
  const deps = { usuario: async () => u, limite: () => true };
  const bloqueada = await ejecutar(deps, 'usuarios:gestionar', UsuarioNuevoSchema, { nombre: 'Ana Pérez', email: 'ana@freire.test', rol: 'DOCENTE' }, async () => 1);
  assert.equal(!bloqueada.ok && bloqueada.codigo, 403);
  const permitida = await ejecutar(deps, 'cuenta:propia', CambioClaveSchema, { actual: 'Freire-AAAA-BBBB', nueva: 'una-clave-nueva-123', confirmacion: 'una-clave-nueva-123' }, async () => 1);
  assert.equal(permitida.ok, true);
});

test('solo el directivo gestiona usuarios', async () => {
  for (const rol of ['DOCENTE', 'ACUDIENTE', 'ESTUDIANTE'] as const) {
    const r = await ejecutar({ usuario: async () => usuario(rol), limite: () => true }, 'usuarios:gestionar', UsuarioNuevoSchema, { nombre: 'Ana Pérez', email: 'ana@freire.test', rol: 'DIRECTIVO' }, async () => 1);
    assert.equal(!r.ok && r.codigo, 403, rol);
  }
});

test('cambio de contraseña: valida longitud, confirmación y que sea distinta', () => {
  assert.ok(!CambioClaveSchema.safeParse({ actual: 'x', nueva: 'corta', confirmacion: 'corta' }).success);
  assert.ok(!CambioClaveSchema.safeParse({ actual: 'x', nueva: 'una-clave-larga-1', confirmacion: 'otra-clave-larga-1' }).success);
  assert.ok(!CambioClaveSchema.safeParse({ actual: 'misma-clave-123', nueva: 'misma-clave-123', confirmacion: 'misma-clave-123' }).success);
  assert.ok(CambioClaveSchema.safeParse({ actual: 'Freire-AAAA-BBBB', nueva: 'una-clave-nueva-123', confirmacion: 'una-clave-nueva-123' }).success);
});

/* ---------- Exportar ---------- */

test('CSV para Excel en español: BOM, punto y coma, coma decimal', () => {
  const csv = aCsv([['Nombre', 'Nota'], ['Ana; María', 4.5], ['Luis "Lucho"', null]], 1);
  assert.ok(csv.startsWith('﻿'));
  assert.equal(csv.slice(1), 'Nombre;Nota\r\n"Ana; María";4,5\r\n"Luis ""Lucho""";\r\n');
});

test('CSV: neutraliza fórmulas (inyección en Excel)', () => {
  const csv = aCsv([['=HYPERLINK("http://malo")', '+1', '-2', '@SUM(A1)', 'normal']]);
  assert.equal(csv.slice(1).trim(), `"'=HYPERLINK(""http://malo"")";'+1;'-2;'@SUM(A1);normal`);
});

test('nombre de archivo seguro', () => {
  assert.equal(nombreArchivo(['planilla', '5° A', 'Matemáticas', 'Periodo 3']), 'planilla-5-a-matematicas-periodo-3.csv');
});

test('exportar: 401 sin sesión, 403 por rol, 400 con parámetros inválidos', async () => {
  const req = (q: string) => new Request(`http://localhost:5260/api/exportar/planilla?${q}`);
  const id = crypto.randomUUID();
  assert.equal((await exportarPlanilla(req(`curso=${id}&materia=${id}`), { usuario: async () => null })).status, 401);
  assert.equal((await exportarPlanilla(req(`curso=${id}&materia=${id}`), { usuario: async () => usuario('ACUDIENTE') })).status, 403);
  assert.equal((await exportarPlanilla(req(`curso=x&materia=${id}`), { usuario: async () => usuario('DOCENTE') })).status, 400);
  assert.equal((await exportarCurso(new Request(`http://localhost:5260/api/exportar/curso?curso=${id}`), { usuario: async () => usuario('DOCENTE') })).status, 403);
});

/* ---------- Modo presentación ---------- */

test('modo presentación: apagado por defecto y en producción', () => {
  assert.equal(modoDemo({}), false);
  assert.equal(modoDemo({ MODO_DEMO: 'false', SEMILLA_CLAVE: 'una-clave-larga' }), false);
  assert.equal(modoDemo({ MODO_DEMO: 'true' }), false); // sin contraseña de demo no hay nada que usar
  assert.equal(modoDemo({ MODO_DEMO: 'true', SEMILLA_CLAVE: 'corta' }), false);
  assert.equal(credencialesDemo('DIRECTIVO', {}), null);
});

test('modo presentación: solo cuentas ficticias .test', () => {
  const env = { MODO_DEMO: 'true', SEMILLA_CLAVE: 'una-clave-larga-123' };
  for (const rol of ROLES) {
    const c = credencialesDemo(rol, env);
    assert.ok(c && c.email.endsWith('@freire.test'), rol);
  }
});

test('comunicados: solo directivo y docente publican; curso obligatorio si es de curso', () => {
  for (const rol of ROLES) assert.equal(puede(rol, 'comunicados:publicar'), rol === 'DIRECTIVO' || rol === 'DOCENTE', rol);
  assert.ok(!ComunicadoSchema.safeParse({ titulo: 'Hola', cuerpo: 'x', alcance: 'CURSO', requiereConfirmacion: true }).success);
  assert.ok(ComunicadoSchema.safeParse({ titulo: 'Hola', cuerpo: 'x', alcance: 'COLEGIO', requiereConfirmacion: true }).success);
});
