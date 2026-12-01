import { nivelDe, redondear, type Escala, type Nivel } from './calculos.ts';

/** Utilidades de presentación (sin dependencias de servidor; sirven en cliente y servidor). */

export interface Tono {
  /** fondo + texto para pastillas */
  pastilla: string;
  /** solo texto */
  texto: string;
  /** barra de progreso */
  barra: string;
}

const TONOS = {
  riesgo: { pastilla: 'bg-marca-50 text-marca-800 ring-1 ring-marca-200', texto: 'text-marca-700', barra: 'bg-marca-600' },
  basico: { pastilla: 'bg-dorado-50 text-dorado-800 ring-1 ring-dorado-200', texto: 'text-dorado-700', barra: 'bg-dorado-300' },
  alto: { pastilla: 'bg-laurel-50 text-laurel-800 ring-1 ring-laurel-200', texto: 'text-laurel-700', barra: 'bg-laurel-500' },
  superior: { pastilla: 'bg-laurel-600 text-white ring-1 ring-laurel-700', texto: 'text-laurel-800', barra: 'bg-laurel-700' },
  vacio: { pastilla: 'bg-carbon-100 text-carbon-600 ring-1 ring-carbon-200', texto: 'text-carbon-500', barra: 'bg-carbon-300' },
} satisfies Record<string, Tono>;

/**
 * Tono de una nota según la configuración: por debajo de la aprobatoria → rojo;
 * entre los niveles aprobados, del más bajo al más alto: dorado → verde → verde intenso.
 */
export function tonoNota(nota: number | null, escala: Escala, niveles: readonly Nivel[]): Tono {
  if (nota === null) return TONOS.vacio;
  const n = redondear(nota, escala.decimales);
  if (n < escala.aprobatoria) return TONOS.riesgo;
  const aprobados = [...niveles].filter((x) => x.hasta >= escala.aprobatoria).sort((a, b) => a.desde - b.desde);
  const i = aprobados.findIndex((x) => n >= x.desde && n <= x.hasta);
  if (i <= 0) return TONOS.basico;
  return i === aprobados.length - 1 ? TONOS.superior : TONOS.alto;
}

export const nombreNivel = (nota: number | null, escala: Escala, niveles: readonly Nivel[]) => nivelDe(nota, niveles, escala.decimales)?.nombre ?? '—';

export const iniciales = (nombres: string, apellidos: string) => `${nombres.trim()[0] ?? ''}${apellidos.trim()[0] ?? ''}`.toUpperCase();

export const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' });

export const TIPO_OBSERVACION = {
  FELICITACION: { nombre: 'Felicitación', clase: 'bg-laurel-50 text-laurel-800 ring-laurel-200', icono: '★' },
  SEGUIMIENTO: { nombre: 'Seguimiento', clase: 'bg-dorado-50 text-dorado-800 ring-dorado-200', icono: '◉' },
  COMPROMISO: { nombre: 'Compromiso', clase: 'bg-marca-50 text-marca-800 ring-marca-200', icono: '✎' },
} as const;
