/**
 * Cálculo de notas. Funciones puras (sin base de datos), usadas en el servidor y en la planilla del docente.
 * Todo sale de la configuración del colegio: escala, decimales, pesos de periodos y niveles de desempeño.
 */

export interface Escala {
  minima: number;
  maxima: number;
  aprobatoria: number;
  decimales: number;
}

export interface Nivel {
  nombre: string;
  desde: number;
  hasta: number;
  orden: number;
}

export interface PeriodoPeso {
  id: string;
  numero: number;
  nombre: string;
  peso: number;
  cerrado: boolean;
}

/** Redondeo "comercial" a n decimales, sin errores de coma flotante (2.45 → 2.5). */
export function redondear(valor: number, decimales: number): number {
  const f = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * f) / f;
}

export const formatearNota = (valor: number | null, e: Pick<Escala, 'decimales'>): string =>
  valor === null ? '—' : redondear(valor, e.decimales).toFixed(e.decimales);

/**
 * Promedio ponderado de los valores presentes. Los pesos se normalizan con lo que ya tiene nota:
 * si van 2 de 4 actividades, el resultado es el acumulado de esas 2.
 */
export function promedioPonderado(items: readonly { valor: number | null; peso: number }[]): number | null {
  let suma = 0;
  let pesos = 0;
  for (const { valor, peso } of items) {
    if (valor === null || !Number.isFinite(valor) || peso <= 0) continue;
    suma += valor * peso;
    pesos += peso;
  }
  return pesos > 0 ? suma / pesos : null;
}

/** Nota del periodo a partir de las actividades (con su peso) y las notas del estudiante. */
export function notaPeriodo(
  actividades: readonly { id: string; peso: number }[],
  notas: ReadonlyMap<string, number>,
): number | null {
  return promedioPonderado(actividades.map((a) => ({ valor: notas.get(a.id) ?? null, peso: a.peso })));
}

/** Nota final (acumulada) a partir de las notas de cada periodo y su peso. */
export function notaFinal(periodos: readonly { peso: number; nota: number | null }[]): number | null {
  return promedioPonderado(periodos.map((p) => ({ valor: p.nota, peso: p.peso })));
}

/** Nivel de desempeño de una nota (comparando con la nota ya redondeada, como se muestra). */
export function nivelDe(nota: number | null, niveles: readonly Nivel[], decimales: number): Nivel | null {
  if (nota === null) return null;
  const n = redondear(nota, decimales);
  return niveles.find((x) => n >= x.desde && n <= x.hasta) ?? null;
}

export const aprobada = (nota: number | null, e: Escala): boolean | null =>
  nota === null ? null : redondear(nota, e.decimales) >= e.aprobatoria;

/* ---------- Validaciones de configuración ---------- */

export function validarEscala(e: Escala): string[] {
  const errores: string[] = [];
  if (!(e.minima >= 0)) errores.push('La nota mínima no puede ser negativa.');
  if (!(e.maxima > e.minima)) errores.push('La nota máxima debe ser mayor que la mínima.');
  if (!(e.aprobatoria >= e.minima && e.aprobatoria <= e.maxima)) errores.push('La nota aprobatoria debe estar dentro de la escala.');
  if (!Number.isInteger(e.decimales) || e.decimales < 0 || e.decimales > 2) errores.push('Los decimales deben ser 0, 1 o 2.');
  if (e.maxima > 100) errores.push('La nota máxima no puede pasar de 100.');
  return errores;
}

export function validarPeriodos(periodos: readonly { numero: number; peso: number }[]): string[] {
  const errores: string[] = [];
  if (periodos.length === 0) errores.push('Debe haber al menos un periodo.');
  const suma = redondear(periodos.reduce((s, p) => s + p.peso, 0), 2);
  if (suma !== 100) errores.push(`Los pesos de los periodos deben sumar 100 % (hoy suman ${suma} %).`);
  if (periodos.some((p) => p.peso <= 0)) errores.push('Cada periodo debe pesar más de 0 %.');
  if (new Set(periodos.map((p) => p.numero)).size !== periodos.length) errores.push('Hay periodos con el mismo número.');
  return errores;
}

/** Los niveles deben cubrir toda la escala, sin huecos ni cruces (con la precisión de los decimales). */
export function validarNiveles(niveles: readonly Nivel[], e: Escala): string[] {
  const errores: string[] = [];
  if (niveles.length === 0) return ['Debe haber al menos un nivel de desempeño.'];
  const paso = 1 / 10 ** e.decimales;
  const orden = [...niveles].sort((a, b) => a.desde - b.desde);
  for (const n of orden) if (n.hasta < n.desde) errores.push(`El nivel "${n.nombre}" tiene el rango al revés.`);
  if (redondear(orden[0].desde, 2) !== redondear(e.minima, 2)) errores.push(`El primer nivel debe empezar en ${e.minima}.`);
  if (redondear(orden.at(-1)!.hasta, 2) !== redondear(e.maxima, 2)) errores.push(`El último nivel debe terminar en ${e.maxima}.`);
  for (let i = 1; i < orden.length; i++) {
    const esperado = redondear(orden[i - 1].hasta + paso, e.decimales);
    if (redondear(orden[i].desde, e.decimales) !== esperado) {
      errores.push(`Entre "${orden[i - 1].nombre}" y "${orden[i].nombre}" hay un hueco o un cruce (el siguiente debería empezar en ${esperado}).`);
    }
  }
  return errores;
}

export function validarNota(valor: number, e: Escala): string | null {
  if (!Number.isFinite(valor)) return 'La nota debe ser un número.';
  if (valor < e.minima || valor > e.maxima) return `La nota debe estar entre ${e.minima} y ${e.maxima}.`;
  if (redondear(valor, e.decimales) !== redondear(valor, 6)) return `Usa máximo ${e.decimales} decimal(es).`;
  return null;
}
