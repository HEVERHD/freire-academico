import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conDescuentoHermanos, estadoCobro, fechaLimite, mesesCobrables, pesos, totalDelDia, validarReglas, type CobroCalculo, type ReglasPago } from '../lib/pagos.ts';

const R: ReglasPago = {
  diaLimite: 5, mesInicio: 2, mesFin: 11, mensualidad: 280000, matricula: 350000, mesMatricula: 1,
  recargoTipo: 'FIJO', recargoValor: 15000, descuentoHermanos: 10, descuentoProntoPago: 3, diaProntoPago: 2, diasRecordatorio: 3,
};
const MARZO: CobroCalculo = { concepto: 'MENSUALIDAD', valorBase: 280000, descuento: 0, fechaLimite: '2026-03-05' };

test('meses cobrables y fecha límite', () => {
  assert.deepEqual(mesesCobrables(R), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(fechaLimite(2026, 3, 5), '2026-03-05');
  assert.equal(fechaLimite(2026, 2, 31), '2026-02-28'); // nunca un día inexistente
});

test('total del día: pronto pago, a tiempo y con recargo', () => {
  assert.equal(totalDelDia(MARZO, R, '2026-03-02').total, 271600); // 3 % de pronto pago
  assert.equal(totalDelDia(MARZO, R, '2026-03-05').total, 280000); // día límite: sin recargo
  assert.equal(totalDelDia(MARZO, R, '2026-03-06').total, 295000); // vencido: +15.000
  assert.equal(totalDelDia(MARZO, { ...R, recargoTipo: 'PORCENTAJE', recargoValor: 5 }, '2026-03-20').total, 294000);
  assert.equal(totalDelDia(MARZO, { ...R, recargoTipo: 'NINGUNO' }, '2026-04-20').total, 280000);
});

test('el descuento de hermanos se resta antes de recargos y pronto pago', () => {
  const c = { ...MARZO, descuento: 28000 };
  assert.equal(totalDelDia(c, R, '2026-03-04').total, 252000);
  assert.equal(totalDelDia(c, R, '2026-03-01').total, 252000 - 7560);
});

test('la matrícula no tiene pronto pago', () => {
  const m: CobroCalculo = { concepto: 'MATRICULA', valorBase: 350000, descuento: 0, fechaLimite: '2026-01-05' };
  assert.equal(totalDelDia(m, R, '2026-01-01').total, 350000);
});

test('estados: pendiente, abonado, vencido y pagado', () => {
  assert.equal(estadoCobro(MARZO, [], R, '2026-03-01').estado, 'PENDIENTE');
  assert.equal(estadoCobro(MARZO, [{ fecha: '2026-03-03', valor: 100000 }], R, '2026-03-04').estado, 'ABONADO');
  const vencido = estadoCobro(MARZO, [], R, '2026-03-10');
  assert.deepEqual([vencido.estado, vencido.saldo], ['VENCIDO', 295000]);
  const pagado = estadoCobro(MARZO, [{ fecha: '2026-03-04', valor: 280000 }], R, '2026-06-01');
  assert.deepEqual([pagado.estado, pagado.saldo], ['PAGADO', 0]); // pagó a tiempo: no le cae recargo después
});

test('pago tarde sin el recargo queda con saldo; con el recargo, pagado', () => {
  const corto = estadoCobro(MARZO, [{ fecha: '2026-03-15', valor: 280000 }], R, '2026-03-15');
  assert.deepEqual([corto.estado, corto.saldo], ['VENCIDO', 15000]);
  assert.equal(estadoCobro(MARZO, [{ fecha: '2026-03-15', valor: 295000 }], R, '2026-03-15').estado, 'PAGADO');
});

test('pagos anulados no cuentan', () => {
  assert.equal(estadoCobro(MARZO, [{ fecha: '2026-03-04', valor: 280000, anulado: true }], R, '2026-03-04').estado, 'PENDIENTE');
});

test('hermanos: el primero por código paga completo, los demás con descuento', () => {
  const r = conDescuentoHermanos([
    { acudienteId: 'mama', estudianteId: 'samuel', codigo: 'EST-2026-0001' },
    { acudienteId: 'mama', estudianteId: 'valentina', codigo: 'EST-2026-0017' },
    { acudienteId: 'papa', estudianteId: 'camila', codigo: 'EST-2026-0009' },
    // mismo estudiante con mamá y papá: no es hermano de sí mismo
    { acudienteId: 'papa2', estudianteId: 'luis', codigo: 'EST-2026-0030' },
    { acudienteId: 'mama2', estudianteId: 'luis', codigo: 'EST-2026-0030' },
  ]);
  assert.deepEqual([...r], ['valentina']);
});

test('validación de reglas', () => {
  assert.deepEqual(validarReglas(R), []);
  assert.ok(validarReglas({ ...R, diaLimite: 31 }).length);
  assert.ok(validarReglas({ ...R, mesInicio: 11, mesFin: 2 }).length);
  assert.ok(validarReglas({ ...R, recargoTipo: 'PORCENTAJE', recargoValor: 150 }).length);
  assert.ok(validarReglas({ ...R, diaProntoPago: 10 }).length); // pronto pago después del límite
});

test('formato en pesos colombianos', () => {
  assert.equal(pesos(280000).replace(/\s/g, ' '), '$ 280.000');
});
