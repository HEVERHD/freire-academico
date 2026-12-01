/**
 * CSV que Excel en español (Colombia) abre bien con doble clic:
 * BOM UTF-8 (tildes), separador ";" y coma decimal.
 * Protege contra inyección de fórmulas: celdas de texto que empiezan con = + - @ (o tab/retorno) se anteponen con '.
 */
export type Celda = string | number | null | undefined;

function celda(v: Celda, decimales: number): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? v.toFixed(decimales).replace('.', ',') : '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function aCsv(filas: readonly (readonly Celda[])[], decimales = 1): string {
  return '﻿' + filas.map((f) => f.map((v) => celda(v, decimales)).join(';')).join('\r\n') + '\r\n';
}

/** Nombre de archivo seguro (ASCII, sin espacios raros). */
export const nombreArchivo = (partes: string[]) =>
  partes
    .join('-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() + '.csv';
