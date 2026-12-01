import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROLES } from '../lib/permisos.ts';
import { AL_FINAL_GENERAL, AL_FINAL_SECCION, GENERAL, SECCIONES, seccionDe } from '../lib/recorridos.ts';

/** Todo el código de la app, para comprobar que cada paso señala algo que existe. */
function fuentes(dir: string): string {
  return readdirSync(dir)
    .map((f) => join(dir, f))
    .map((p) => (statSync(p).isDirectory() ? fuentes(p) : p.endsWith('.tsx') ? readFileSync(p, 'utf-8') : ''))
    .join('\n');
}
const codigo = fuentes('app');
const marcado = (objetivo: string) => {
  if (objetivo.startsWith('nav-/')) return codigo.includes('data-tour={`nav-${i.href}`}');
  return codigo.includes(`'${objetivo}'`) || codigo.includes(`"${objetivo}"`);
};

test('cada paso de cada recorrido señala un elemento marcado con data-tour', () => {
  const todos = [
    ...Object.values(GENERAL).flat(),
    ...SECCIONES.flatMap((s) => Object.values(s.pasos).flat()),
    AL_FINAL_GENERAL,
    AL_FINAL_SECCION,
  ];
  const faltan = [...new Set(todos.map((p) => p.objetivo).filter((o): o is string => !!o && !marcado(o)))];
  assert.deepEqual(faltan, []);
});

test('todos los roles tienen recorrido general', () => {
  for (const r of ROLES) assert.ok(GENERAL[r].length > 0, r);
});

test('cada ruta abre el recorrido de su sección según el rol', () => {
  assert.equal(seccionDe('/configuracion', 'DIRECTIVO')?.clave, 'configuracion');
  assert.equal(seccionDe('/configuracion', 'DOCENTE'), null);
  assert.equal(seccionDe('/notas', 'DOCENTE')?.clave, 'notas');
  assert.equal(seccionDe('/notas/c1/m1', 'DOCENTE')?.clave, 'planilla');
  assert.equal(seccionDe('/asistencia/c1', 'DIRECTIVO')?.clave, 'tomar-lista');
  assert.equal(seccionDe('/pagos', 'ACUDIENTE')?.clave, 'pagos');
  assert.equal(seccionDe('/pagos', 'ESTUDIANTE'), null);
  assert.equal(seccionDe('/estudiantes/e1', 'ACUDIENTE')?.clave, 'ficha');
  assert.equal(seccionDe('/panel', 'DIRECTIVO'), null);
});

test('las claves de sección no se repiten', () => {
  const claves = SECCIONES.map((s) => s.clave);
  assert.equal(new Set(claves).size, claves.length);
});
