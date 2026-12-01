/**
 * Cálculo de cobros (puro, sin base de datos). Valores en pesos colombianos enteros.
 *
 * Total que corresponde pagar en una fecha:
 *   valorBase − descuento fijo (p. ej. hermanos) − pronto pago (si aplica ese día) + recargo (si ya venció)
 * Un cobro queda PAGADO si lo abonado cubre el total del día del último pago
 * (así, pagar a tiempo no genera recargo después).
 */

export type TipoRecargo = 'NINGUNO' | 'FIJO' | 'PORCENTAJE';
export type Concepto = 'MATRICULA' | 'MENSUALIDAD';
export type EstadoCobro = 'PAGADO' | 'ABONADO' | 'PENDIENTE' | 'VENCIDO';

export interface ReglasPago {
  diaLimite: number;
  mesInicio: number;
  mesFin: number;
  mensualidad: number;
  matricula: number;
  mesMatricula: number;
  recargoTipo: TipoRecargo;
  recargoValor: number;
  descuentoHermanos: number;
  descuentoProntoPago: number;
  diaProntoPago: number;
  diasRecordatorio: number;
}

export interface CobroCalculo {
  concepto: Concepto;
  valorBase: number;
  descuento: number;
  /** YYYY-MM-DD */
  fechaLimite: string;
}

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const pesos = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

export const fechaLimite = (anio: number, mes: number, dia: number) =>
  `${anio}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, 28)).padStart(2, '0')}`;

/** Meses que se cobran en el año según las reglas (p. ej. 2..11). */
export const mesesCobrables = (r: Pick<ReglasPago, 'mesInicio' | 'mesFin'>) =>
  Array.from({ length: Math.max(0, r.mesFin - r.mesInicio + 1) }, (_, i) => r.mesInicio + i);

export interface DetalleTotal {
  base: number;
  descuento: number;
  prontoPago: number;
  recargo: number;
  total: number;
}

/** Total a pagar en `fecha` (YYYY-MM-DD). */
export function totalDelDia(c: CobroCalculo, r: ReglasPago, fecha: string): DetalleTotal {
  const neto = Math.max(0, c.valorBase - c.descuento);
  let prontoPago = 0;
  if (c.concepto === 'MENSUALIDAD' && r.descuentoProntoPago > 0 && r.diaProntoPago > 0) {
    const limitePronto = `${c.fechaLimite.slice(0, 8)}${String(Math.min(r.diaProntoPago, 28)).padStart(2, '0')}`;
    if (fecha <= limitePronto) prontoPago = Math.round((neto * r.descuentoProntoPago) / 100);
  }
  let recargo = 0;
  if (fecha > c.fechaLimite) {
    if (r.recargoTipo === 'FIJO') recargo = Math.round(r.recargoValor);
    else if (r.recargoTipo === 'PORCENTAJE') recargo = Math.round((neto * r.recargoValor) / 100);
  }
  return { base: c.valorBase, descuento: c.descuento, prontoPago, recargo, total: Math.max(0, neto - prontoPago + recargo) };
}

export interface ResultadoCobro {
  estado: EstadoCobro;
  pagado: number;
  /** Lo que falta hoy (0 si está pagado) */
  saldo: number;
  /** Detalle del total que aplica: el del último pago si quedó pagado; si no, el de hoy */
  detalle: DetalleTotal;
}

export function estadoCobro(c: CobroCalculo, pagos: readonly { fecha: string; valor: number; anulado?: boolean }[], r: ReglasPago, hoy: string): ResultadoCobro {
  const validos = pagos.filter((p) => !p.anulado);
  const pagado = validos.reduce((s, p) => s + p.valor, 0);
  if (validos.length) {
    const ultima = validos.map((p) => p.fecha).sort().at(-1)!;
    const delPago = totalDelDia(c, r, ultima);
    if (pagado >= delPago.total) return { estado: 'PAGADO', pagado, saldo: 0, detalle: delPago };
  }
  const hoyDetalle = totalDelDia(c, r, hoy);
  const saldo = Math.max(0, hoyDetalle.total - pagado);
  const estado: EstadoCobro = hoy > c.fechaLimite ? 'VENCIDO' : pagado > 0 ? 'ABONADO' : 'PENDIENTE';
  return { estado, pagado, saldo, detalle: hoyDetalle };
}

/**
 * Hermanos: estudiantes que comparten acudiente. En cada grupo, el primero (por código) paga completo
 * y los demás reciben el descuento. Devuelve el conjunto de estudiantes con descuento.
 */
export function conDescuentoHermanos(vinculos: readonly { acudienteId: string; estudianteId: string; codigo: string }[]): Set<string> {
  const grupos = new Map<string, { estudianteId: string; codigo: string }[]>();
  for (const v of vinculos) (grupos.get(v.acudienteId) ?? grupos.set(v.acudienteId, []).get(v.acudienteId)!).push(v);
  const salida = new Set<string>();
  for (const g of grupos.values()) {
    const unicos = [...new Map(g.map((x) => [x.estudianteId, x])).values()].sort((a, b) => a.codigo.localeCompare(b.codigo));
    for (const x of unicos.slice(1)) salida.add(x.estudianteId);
  }
  return salida;
}

export function validarReglas(r: ReglasPago): string[] {
  const e: string[] = [];
  if (!Number.isInteger(r.diaLimite) || r.diaLimite < 1 || r.diaLimite > 28) e.push('El día límite debe estar entre 1 y 28.');
  if (r.mesInicio < 1 || r.mesFin > 12 || r.mesInicio > r.mesFin) e.push('Revisa los meses de cobro (de enero a diciembre, inicio ≤ fin).');
  if (r.mesMatricula < 1 || r.mesMatricula > 12) e.push('El mes de matrícula debe estar entre 1 y 12.');
  if (r.mensualidad < 0 || r.matricula < 0) e.push('Los valores no pueden ser negativos.');
  if (r.recargoTipo === 'PORCENTAJE' && (r.recargoValor < 0 || r.recargoValor > 100)) e.push('El recargo en porcentaje debe estar entre 0 y 100.');
  if (r.recargoTipo === 'FIJO' && r.recargoValor < 0) e.push('El recargo no puede ser negativo.');
  if (r.descuentoHermanos < 0 || r.descuentoHermanos > 100 || r.descuentoProntoPago < 0 || r.descuentoProntoPago > 100) e.push('Los descuentos deben estar entre 0 y 100 %.');
  if (r.descuentoProntoPago > 0 && (r.diaProntoPago < 1 || r.diaProntoPago > r.diaLimite)) e.push('El día de pronto pago debe estar entre 1 y el día límite.');
  if (r.diasRecordatorio < 0 || r.diasRecordatorio > 15) e.push('Los días de recordatorio deben estar entre 0 y 15.');
  return e;
}
