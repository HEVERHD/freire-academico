/**
 * Grados del colegio, de preescolar a once. Preescolar usa números negativos para que cada nivel
 * tenga su propio grado (y su propia tarifa) y quede ordenado antes de primero: Transición es 0.
 */
export const GRADOS = [
  { grado: -3, nombre: 'Párvulo' },
  { grado: -2, nombre: 'Prejardín' },
  { grado: -1, nombre: 'Jardín' },
  { grado: 0, nombre: 'Transición' },
  { grado: 1, nombre: 'Primero' },
  { grado: 2, nombre: 'Segundo' },
  { grado: 3, nombre: 'Tercero' },
  { grado: 4, nombre: 'Cuarto' },
  { grado: 5, nombre: 'Quinto' },
  { grado: 6, nombre: 'Sexto' },
  { grado: 7, nombre: 'Séptimo' },
  { grado: 8, nombre: 'Octavo' },
  { grado: 9, nombre: 'Noveno' },
  { grado: 10, nombre: 'Décimo' },
  { grado: 11, nombre: 'Undécimo' },
] as const;

export const GRADO_MIN = -3;
export const GRADO_MAX = 13;

/** "Jardín", "Primero", "Grado 12"… para mostrar un número de grado. */
export const nombreGrado = (g: number) => GRADOS.find((x) => x.grado === g)?.nombre ?? `Grado ${g}`;

const plano = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Formas en que suelen escribir cada grado (sin tildes, en minúscula). */
const SINONIMOS: [RegExp, number][] = [
  [/^(parvulos?|caminadores?|maternal)$/, -3],
  [/^pre ?jardin$/, -2],
  [/^jardin$/, -1],
  [/^(tra\w*ion|preescolar|grado cero|cero)$/, 0],
  [/^(primero|1ro|1 ?ero)$/, 1],
  [/^(segundo|2do)$/, 2],
  [/^(tercero|3ro|3 ?ero)$/, 3],
  [/^(cuarto|4to)$/, 4],
  [/^(quinto|5to)$/, 5],
  [/^(sexto|6to)$/, 6],
  [/^(septimo|7mo)$/, 7],
  [/^(octavo|8vo)$/, 8],
  [/^(noveno|9no)$/, 9],
  [/^(decimo|10mo)$/, 10],
  [/^(undecimo|once|11vo)$/, 11],
];

/**
 * Grado de un texto como "Jardín", "Pre jardín", "Primero", "5", "5°" o "grado 5".
 * Devuelve undefined si no es un solo grado reconocible ("10 y 11", "Hoja3").
 */
export function gradoDeTexto(texto: string): number | undefined {
  const t = plano(texto).replace(/^grado /, '');
  for (const [re, g] of SINONIMOS) if (re.test(t)) return g;
  const n = t.match(/^(\d{1,2})( [a-z])?$/)?.[1];
  if (n !== undefined && Number(n) <= GRADO_MAX) return Number(n);
  return undefined;
}
