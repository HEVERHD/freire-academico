import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aprobada,
  formatearNota,
  nivelDe,
  notaFinal,
  notaPeriodo,
  promedioPonderado,
  redondear,
  validarEscala,
  validarNiveles,
  validarNota,
  validarPeriodos,
  type Escala,
  type Nivel,
} from '../lib/calculos.ts';

const ESCALA: Escala = { minima: 1, maxima: 5, aprobatoria: 3, decimales: 1 };
const NIVELES: Nivel[] = [
  { nombre: 'Bajo', desde: 1, hasta: 2.9, orden: 1 },
  { nombre: 'Básico', desde: 3, hasta: 3.9, orden: 2 },
  { nombre: 'Alto', desde: 4, hasta: 4.5, orden: 3 },
  { nombre: 'Superior', desde: 4.6, hasta: 5, orden: 4 },
];

test('redondeo sin errores de coma flotante', () => {
  assert.equal(redondear(2.45, 1), 2.5);
  assert.equal(redondear(2.95, 1), 3);
  assert.equal(redondear(4.444, 2), 4.44);
  assert.equal(formatearNota(3, ESCALA), '3.0');
  assert.equal(formatearNota(null, ESCALA), '—');
});

test('promedio ponderado normaliza con lo que ya tiene nota', () => {
  assert.equal(promedioPonderado([{ valor: 4, peso: 30 }, { valor: 3, peso: 70 }]), 3.3);
  // Solo una actividad con nota: el acumulado es esa nota.
  assert.equal(promedioPonderado([{ valor: 4, peso: 30 }, { valor: null, peso: 70 }]), 4);
  assert.equal(promedioPonderado([{ valor: null, peso: 50 }]), null);
  assert.equal(promedioPonderado([]), null);
});

test('nota de periodo con actividades de distinto peso', () => {
  const acts = [{ id: 'a', peso: 20 }, { id: 'b', peso: 30 }, { id: 'c', peso: 50 }];
  const n = notaPeriodo(acts, new Map([['a', 5], ['b', 4], ['c', 3]]));
  assert.equal(redondear(n!, 2), 3.7);
});

test('nota final con pesos de periodo', () => {
  assert.equal(redondear(notaFinal([{ peso: 25, nota: 4 }, { peso: 25, nota: 3 }, { peso: 50, nota: 5 }])!, 2), 4.25);
  // Periodos sin nota todavía no cuentan (acumulado)
  assert.equal(notaFinal([{ peso: 25, nota: 4 }, { peso: 75, nota: null }]), 4);
});

test('nivel de desempeño usando la nota redondeada', () => {
  assert.equal(nivelDe(2.95, NIVELES, 1)?.nombre, 'Básico'); // 2.95 → 3.0
  assert.equal(nivelDe(2.94, NIVELES, 1)?.nombre, 'Bajo');
  assert.equal(nivelDe(4.55, NIVELES, 1)?.nombre, 'Superior');
  assert.equal(nivelDe(null, NIVELES, 1), null);
  assert.equal(aprobada(2.96, ESCALA), true);
  assert.equal(aprobada(2.9, ESCALA), false);
});

test('validación de escala', () => {
  assert.deepEqual(validarEscala(ESCALA), []);
  assert.ok(validarEscala({ ...ESCALA, maxima: 1 }).length > 0);
  assert.ok(validarEscala({ ...ESCALA, aprobatoria: 6 }).length > 0);
  assert.ok(validarEscala({ ...ESCALA, decimales: 3 }).length > 0);
  // Escala 0–10 también es válida
  assert.deepEqual(validarEscala({ minima: 0, maxima: 10, aprobatoria: 6, decimales: 1 }), []);
});

test('los pesos de los periodos deben sumar 100', () => {
  assert.deepEqual(validarPeriodos([1, 2, 3, 4].map((numero) => ({ numero, peso: 25 }))), []);
  assert.deepEqual(validarPeriodos([{ numero: 1, peso: 30 }, { numero: 2, peso: 30 }, { numero: 3, peso: 40 }]), []);
  assert.ok(validarPeriodos([{ numero: 1, peso: 50 }, { numero: 2, peso: 40 }])[0].includes('90'));
  assert.ok(validarPeriodos([{ numero: 1, peso: 50 }, { numero: 1, peso: 50 }]).length > 0);
});

test('los niveles deben cubrir la escala sin huecos ni cruces', () => {
  assert.deepEqual(validarNiveles(NIVELES, ESCALA), []);
  const conHueco = NIVELES.map((n) => (n.nombre === 'Alto' ? { ...n, desde: 4.1 } : n));
  assert.ok(validarNiveles(conHueco, ESCALA).some((e) => e.includes('hueco')));
  const incompleto = NIVELES.slice(0, 3);
  assert.ok(validarNiveles(incompleto, ESCALA).some((e) => e.includes('terminar en 5')));
});

test('validación de una nota según la escala', () => {
  assert.equal(validarNota(4.5, ESCALA), null);
  assert.ok(validarNota(5.5, ESCALA));
  assert.ok(validarNota(0.5, ESCALA));
  assert.ok(validarNota(4.55, ESCALA)); // más decimales de los permitidos
  assert.ok(validarNota(Number.NaN, ESCALA));
});
