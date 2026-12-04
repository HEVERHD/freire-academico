/**
 * Lectura de listados para importar estudiantes (funciones puras, se usan en el navegador y en pruebas).
 *
 * Dos formatos:
 *  - Lista rápida: una persona por línea, tal como vienen los listados del colegio
 *    ("01. Nombre Nombre Apellido Apellido"). Se ignoran títulos como "Grado: 10" o "NOMBRE DE ESTUDIANTE".
 *  - Plantilla: filas copiadas de Excel (tabulador) o un CSV (; o ,) con las columnas
 *    Curso · Nombres · Apellidos · Acudiente · Correo del acudiente · Parentesco.
 *
 * Nada de esto decide por sí solo: el resultado se muestra en una vista previa editable antes de guardar.
 */

import { gradoDeTexto } from './grados.ts';

export interface FilaImportada {
  /** Número de línea en lo pegado (para ubicar errores) */
  linea: number;
  nombres: string;
  apellidos: string;
  /** Texto del curso tal como venía (solo plantilla) */
  curso?: string;
  acudiente?: { nombre: string; email: string; parentesco: string };
  /** Problemas que impiden guardar la fila */
  errores: string[];
}

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ═════════════ Nombres ═════════════ */

/** Partículas que van pegadas al apellido o nombre siguiente: "de la Cruz", "del Río". */
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'san', 'van', 'von', 'da', 'di']);

/** Quita la numeración inicial ("01.", "07 ", "10.", "3)", "4 -") y espacios de sobra. */
export function quitarNumeracion(linea: string): string {
  return linea.replace(/^\s*\d{1,4}\s*[.)\-:°º]*\s*/, '').replace(/\s+/g, ' ').trim();
}

/** "MauraAndrea" → "Maura Andrea": separa palabras pegadas (minúscula seguida de mayúscula). */
export function separarPegadas(texto: string): string {
  return texto.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');
}

/** Pone en mayúscula inicial cada palabra si todo venía en MAYÚSCULAS o en minúsculas. */
export function capitalizar(texto: string): string {
  const letras = texto.replace(/[^\p{L}]/gu, '');
  if (letras && letras !== letras.toUpperCase() && letras !== letras.toLowerCase()) return texto; // ya viene mezclado: se respeta
  return texto
    .toLowerCase()
    .split(' ')
    .map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

/** Agrupa partículas con la palabra siguiente: ["Maria","de","la","Cruz"] → ["Maria","de la Cruz"]. */
function bloques(palabras: string[]): string[] {
  const r: string[] = [];
  let pendiente = '';
  for (const p of palabras) {
    if (PARTICULAS.has(p.toLowerCase())) { pendiente += `${p} `; continue; }
    r.push(pendiente + p);
    pendiente = '';
  }
  if (pendiente) r.push(pendiente.trim());
  return r;
}

/**
 * Separa un nombre completo en nombres y apellidos según la costumbre colombiana:
 * los dos últimos bloques son los apellidos; con tres bloques, uno es nombre y dos apellidos.
 * Es una suposición: la vista previa deja corregirla.
 */
export function separarNombre(completo: string): { nombres: string; apellidos: string } {
  const b = bloques(completo.split(' ').filter(Boolean));
  if (b.length <= 1) return { nombres: b[0] ?? '', apellidos: '' };
  if (b.length === 2) return { nombres: b[0], apellidos: b[1] };
  return { nombres: b.slice(0, -2).join(' '), apellidos: b.slice(-2).join(' ') };
}

/** Limpia una línea de un listado: numeración, palabras pegadas, espacios y mayúsculas. */
export function limpiarNombre(linea: string): string {
  return capitalizar(separarPegadas(quitarNumeracion(linea)).replace(/\s+/g, ' ').trim());
}

/** Líneas que son títulos del listado, no estudiantes. */
function esTitulo(linea: string): boolean {
  const t = linea.trim();
  return t.includes(':') || /^(nombres?|apellidos?|estudiantes?|alumnos?|n[.º°o]?|no\.?|#)(\s|$)/i.test(t) || /^nombre de/i.test(t)
    || /^(grados?|docentes?|profesora?|profe|director(a)?|titular|curso|jornada|sede|a[ñn]o|listado|lista)(?![\p{L}])/iu.test(t);
}

const validar = (nombres: string, apellidos: string): string[] => {
  const e: string[] = [];
  if (nombres.length < 2) e.push('Falta el nombre');
  if (apellidos.length < 2) e.push('Falta el apellido');
  if (nombres.length > 80 || apellidos.length > 80) e.push('Demasiado largo');
  if (/\d/.test(nombres + apellidos)) e.push('Tiene números');
  return e;
};

/** Marca repetidos dentro de lo pegado (mismo nombre completo, sin importar tildes ni mayúsculas). */
export const claveNombre = (nombres: string, apellidos: string) =>
  `${nombres} ${apellidos}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Errores de una fila (sin contar repetidos). Se usa al leer y cada vez que se edita la vista previa. */
export function erroresDe(f: Pick<FilaImportada, 'nombres' | 'apellidos' | 'curso' | 'acudiente'>, modoPlantilla: boolean): string[] {
  const e = validar(f.nombres.trim(), f.apellidos.trim());
  if (modoPlantilla && !f.curso?.trim()) e.push('Falta el curso');
  if (f.acudiente) {
    if (!CORREO.test(f.acudiente.email)) e.push('Correo del acudiente inválido');
    if (f.acudiente.nombre.trim().length < 3) e.push('Falta el nombre del acudiente');
  }
  return e;
}

/** Recalcula los errores de todas las filas (después de editar la vista previa). */
export function revisarFilas(filas: FilaImportada[], modoPlantilla: boolean): FilaImportada[] {
  return marcarRepetidos(filas.map((f) => ({ ...f, errores: erroresDe(f, modoPlantilla) })));
}

function marcarRepetidos(filas: FilaImportada[]): FilaImportada[] {
  const vistos = new Map<string, number>();
  for (const f of filas) {
    const k = `${(f.curso ?? '').toLowerCase()}|${claveNombre(f.nombres, f.apellidos)}`;
    const previa = vistos.get(k);
    if (previa !== undefined) f.errores.push(`Repetido (línea ${previa})`);
    else vistos.set(k, f.linea);
  }
  return filas;
}

/* ═════════════ Lista rápida ═════════════ */

export function leerListaRapida(texto: string): FilaImportada[] {
  const filas: FilaImportada[] = [];
  texto.split(/\r?\n/).forEach((cruda, i) => {
    const sinTab = cruda.split('\t').find((c) => c.trim()) ?? ''; // si pegan desde Excel con columnas vacías
    if (!sinTab.trim() || esTitulo(sinTab)) return;
    const limpio = limpiarNombre(sinTab);
    if (!limpio) return;
    const { nombres, apellidos } = separarNombre(limpio);
    filas.push({ linea: i + 1, nombres, apellidos, errores: validar(nombres, apellidos) });
  });
  return marcarRepetidos(filas);
}

/* ═════════════ Plantilla ═════════════ */

export const COLUMNAS_PLANTILLA = ['Curso', 'Nombres', 'Apellidos', 'Acudiente', 'Correo del acudiente', 'Parentesco'] as const;
/** Fila de ejemplo de la plantilla: se ignora al leer porque el curso empieza por "Ejemplo". */
export const EJEMPLO_PLANTILLA = ['Ejemplo: 1° A', 'Ana Sofía', 'Pérez Gómez', 'Luisa Gómez', 'correo@ejemplo.com', 'Madre'] as const;

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Divide una línea CSV respetando comillas. */
function partirCsv(linea: string, sep: string): string[] {
  const r: string[] = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (comillas) {
      if (c === '"' && linea[i + 1] === '"') { actual += '"'; i++; }
      else if (c === '"') comillas = false;
      else actual += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { r.push(actual); actual = ''; }
    else actual += c;
  }
  r.push(actual);
  return r;
}

export function leerPlantilla(texto: string): FilaImportada[] {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/);
  const muestra = lineas.find((l) => l.trim()) ?? '';
  const sep = muestra.includes('\t') ? '\t' : muestra.includes(';') ? ';' : ',';
  const filas: FilaImportada[] = [];
  lineas.forEach((cruda, i) => {
    if (!cruda.trim()) return;
    const c = (sep === '\t' ? cruda.split('\t') : partirCsv(cruda, sep)).map((x) => x.replace(/^'/, '').trim());
    if (sinTildes(c[0] ?? '') === 'curso' || sinTildes(c[1] ?? '').startsWith('nombre')) return; // encabezado
    if (c.every((x) => !x)) return;
    if (sinTildes(c[0] ?? '').startsWith('ejemplo')) return; // fila de ejemplo de la plantilla
    const [curso = '', nombresC = '', apellidosC = '', acudiente = '', email = '', parentesco = ''] = c;
    const nombres = capitalizar(separarPegadas(nombresC).replace(/\s+/g, ' '));
    const apellidos = capitalizar(separarPegadas(apellidosC).replace(/\s+/g, ' '));
    const fila: FilaImportada = { linea: i + 1, curso, nombres, apellidos, errores: [] };
    if (acudiente || email) {
      fila.acudiente = { nombre: capitalizar(acudiente.replace(/\s+/g, ' ')), email: email.toLowerCase(), parentesco: capitalizar(parentesco) || 'Acudiente' };
    }
    fila.errores = erroresDe(fila, true);
    filas.push(fila);
  });
  return marcarRepetidos(filas);
}

/* ═════════════ Cursos ═════════════ */

/** "10° A", "10A", "10 a", "10-A" → "10a": para emparejar lo escrito con los cursos del colegio. */
export const claveCurso = (s: string) => sinTildes(s).replace(/[°º\s\-_.]/g, '').replace(/grado/g, '');

export function buscarCurso<T extends { nombre: string }>(texto: string, cursos: readonly T[]): T | undefined {
  const k = claveCurso(texto);
  return k ? cursos.find((c) => claveCurso(c.nombre) === k) : undefined;
}

/* ═════════════ Excel con varias pestañas ═════════════ */

/** Un bloque de estudiantes de una pestaña: la pestaña completa o una parte si la numeración vuelve a empezar. */
export interface Grupo {
  hoja: string;
  /** 1, 2… dentro de la pestaña */
  parte: number;
  partes: number;
  /** Títulos que había encima ("Grado: 10 y 11 · Docente: …"), para ayudar a elegir el curso */
  pista: string;
  lineas: string[];
}

/**
 * Divide cada pestaña en grupos. Se empieza un grupo nuevo cuando la numeración vuelve a 1
 * (dos cursos seguidos en la misma hoja) o cuando aparece un título después de una lista.
 */
export function gruposDeHojas(hojas: readonly { nombre: string; filas: readonly { celdas: readonly string[] }[] }[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const h of hojas) {
    const deHoja: Grupo[] = [];
    let titulos: string[] = [];
    let actual: string[] = [];
    let ultimo = 0;
    const cerrar = () => {
      if (actual.length) deHoja.push({ hoja: h.nombre, parte: 0, partes: 0, pista: titulos.join(' · '), lineas: actual });
      actual = [];
      ultimo = 0;
    };
    for (const f of h.filas) {
      const texto = f.celdas.join(' ').trim();
      if (!texto) continue;
      if (esTitulo(texto)) {
        if (actual.length) { cerrar(); titulos = []; }
        if (!/^nombre/i.test(texto)) titulos.push(texto);
        continue;
      }
      const n = Number(texto.match(/^\s*(\d{1,3})(?!\d)/)?.[1] ?? NaN);
      if (n === 1 && ultimo > 1) cerrar();
      if (Number.isFinite(n)) ultimo = n;
      actual.push(texto);
    }
    cerrar();
    deHoja.forEach((g, i) => { g.parte = i + 1; g.partes = deHoja.length; });
    grupos.push(...deHoja);
  }
  return grupos;
}

/** Nombres que Excel pone por defecto ("Hoja1", "Sheet2"): su número no dice el curso. */
const pestanaGenerica = (nombre: string) => /^(hoja|sheet|libro|pesta[ñn]a)\s*\d+$/i.test(nombre.trim());

/** Lo que dice el título "Grado: Jardín" (o "Grado. Jardín") encima del listado, si lo hay. */
export function gradoEscrito(g: Grupo): string | undefined {
  const m = g.pista.match(/(?:^|·)\s*grados?\s*[:.\-]?\s*([^·]+)/i);
  const t = m?.[1].trim();
  return t ? capitalizar(t) : undefined;
}

/**
 * Curso probable para un grupo: por el nombre de la pestaña, o por el grado escrito encima del listado
 * ("Grado: Jardín", "Grado: 3") si en el colegio hay un solo curso de ese grado.
 */
export function sugerirCurso<T extends { nombre: string; grado?: number }>(g: Grupo, cursos: readonly T[]): T | undefined {
  const escrito = gradoEscrito(g);
  const textos = [pestanaGenerica(g.hoja) ? '' : g.hoja, escrito ?? ''].filter(Boolean);
  for (const t of textos) {
    const directo = buscarCurso(t, cursos);
    if (directo) return directo;
    const grado = gradoDeTexto(t);
    if (grado === undefined) continue;
    const candidatos = cursos.filter((c) => (c.grado ?? gradoDeTexto(c.nombre.replace(/\s*[a-z]$/i, '').replace(/[°º]/g, ''))) === grado);
    if (candidatos.length === 1) return candidatos[0];
  }
  return undefined;
}
