/**
 * Evidencias de tareas (fotos y PDF) — validación y limpieza SIN dependencias.
 *
 * - El tipo se decide por los primeros bytes (firma), nunca por la extensión ni por lo que diga el navegador.
 * - Fotos: se quitan los metadatos (EXIF con GPS, XMP, IPTC, comentarios). De EXIF solo se conserva la
 *   orientación, reescrita en un bloque mínimo, para que la foto del celular no aparezca girada.
 * - PDF: se rechazan los que traen JavaScript, acciones que abren cosas o archivos incrustados
 *   (también dentro de los flujos comprimidos).
 */
import { constants, inflateSync } from 'node:zlib';

import { MAX_BYTES_EVIDENCIA, type TipoEvidencia } from './evidencia-comun.ts';
export * from './evidencia-comun.ts';

export class EvidenciaInvalida extends Error {}

export function detectarTipo(b: Uint8Array): TipoEvidencia | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
  // %PDF- (algunos generadores dejan basura antes; se exige al inicio, es lo más seguro)
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return 'application/pdf';
  return null;
}

/* ---------------- JPEG ---------------- */

/** Lee la orientación EXIF (1–8) de un segmento APP1 "Exif". */
function orientacionExif(seg: Uint8Array): number | null {
  // seg = contenido del APP1 sin marcador ni longitud: "Exif\0\0" + TIFF
  if (seg.length < 14 || seg[0] !== 0x45 || seg[1] !== 0x78 || seg[2] !== 0x69 || seg[3] !== 0x66) return null;
  const t = seg.subarray(6);
  const le = t[0] === 0x49 && t[1] === 0x49;
  if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return null;
  const v = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const u16 = (o: number) => v.getUint16(o, le);
  const u32 = (o: number) => v.getUint32(o, le);
  try {
    const ifd = u32(4);
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === 0x0112) {
        const val = u16(e + 8);
        return val >= 1 && val <= 8 ? val : null;
      }
    }
  } catch { /* EXIF corrupto: se ignora */ }
  return null;
}

/** APP1 Exif mínimo con una sola etiqueta: Orientation. */
function app1Orientacion(o: number): Uint8Array {
  const tiff = [
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // big endian, IFD0 en 8
    0x00, 0x01, // 1 entrada
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, o, 0x00, 0x00, // Orientation SHORT 1 = o
    0x00, 0x00, 0x00, 0x00, // sin siguiente IFD
  ];
  const cuerpo = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const largo = cuerpo.length + 2;
  return Uint8Array.from([0xff, 0xe1, largo >> 8, largo & 0xff, ...cuerpo]);
}

export function limpiarJpeg(b: Uint8Array): Uint8Array {
  const partes: Uint8Array[] = [b.subarray(0, 2)];
  let orientacion: number | null = null;
  let i = 2;
  for (;;) {
    if (i + 4 > b.length || b[i] !== 0xff) throw new EvidenciaInvalida('La foto está dañada.');
    let m = b[i + 1];
    while (m === 0xff && i + 2 < b.length) { i++; m = b[i + 1]; } // relleno 0xFF
    if (m === 0xda) { partes.push(b.subarray(i)); break; } // inicio de la imagen comprimida: el resto se copia tal cual
    if (m === 0xd9) throw new EvidenciaInvalida('La foto está dañada.');
    const largo = (b[i + 2] << 8) | b[i + 3];
    if (largo < 2 || i + 2 + largo > b.length) throw new EvidenciaInvalida('La foto está dañada.');
    const seg = b.subarray(i, i + 2 + largo);
    const datos = seg.subarray(4);
    if (m === 0xe1) {
      orientacion ??= orientacionExif(datos); // EXIF/XMP: fuera (aquí van el GPS, la cámara, la fecha…)
    } else if ((m >= 0xe3 && m <= 0xed) || m === 0xef || m === 0xfe) {
      // APP3–APP13 (IPTC, etc.), APP15 y comentarios: fuera
    } else {
      partes.push(seg); // APP0 (JFIF), APP2 (perfil de color), APP14 (Adobe), tablas y marcos: se conservan
    }
    i += 2 + largo;
  }
  if (orientacion && orientacion !== 1) partes.splice(1, 0, app1Orientacion(orientacion));
  const total = partes.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}

/* ---------------- PNG ---------------- */

const PNG_FUERA = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

export function limpiarPng(b: Uint8Array): Uint8Array {
  const partes: Uint8Array[] = [b.subarray(0, 8)];
  let i = 8;
  let fin = false;
  while (i + 12 <= b.length) {
    const largo = ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
    const tipo = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    const total = 12 + largo;
    if (i + total > b.length) throw new EvidenciaInvalida('La imagen está dañada.');
    if (!PNG_FUERA.has(tipo)) partes.push(b.subarray(i, i + total));
    i += total;
    if (tipo === 'IEND') { fin = true; break; }
  }
  if (!fin) throw new EvidenciaInvalida('La imagen está dañada.');
  const out = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}

/* ---------------- PDF ---------------- */

// Nombres PDF que ejecutan código, abren cosas solas o esconden archivos. Los nombres admiten
// escapes #xx (/J#61vaScript), por eso se normaliza antes de buscar.
// (OpenAction solo, sin JavaScript, es inofensivo y muy común: fija el zoom inicial.)
const PDF_PELIGROSO = /\/(JavaScript|JS|Launch|EmbeddedFile|EmbeddedFiles|RichMedia|XFA|SubmitForm|ImportData|GoToR|GoToE)(?![A-Za-z0-9])/;
const MAX_INFLADO = 40 * 1024 * 1024; // tope total al descomprimir (defensa contra "bombas" zip)

const normalizarNombres = (t: string) => t.replace(/#([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

/** Texto de los flujos comprimidos (FlateDecode): ahí pueden esconderse diccionarios (object streams). */
function flujosInflados(b: Uint8Array, texto: string): string[] {
  const out: string[] = [];
  let usado = 0;
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const ini = m.index + m[0].length;
    const fin = texto.indexOf('endstream', ini);
    if (fin < 0) break;
    re.lastIndex = fin;
    const cab = texto.slice(Math.max(0, m.index - 300), m.index);
    if (!/FlateDecode/.test(cab)) continue;
    try {
      const inflado = inflateSync(b.subarray(ini, fin), { maxOutputLength: MAX_INFLADO - usado, finishFlush: constants.Z_SYNC_FLUSH });
      usado += inflado.length;
      out.push(new TextDecoder('latin1').decode(inflado));
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE') throw new EvidenciaInvalida('El PDF es demasiado complejo. Guárdalo de nuevo como PDF e intenta otra vez.');
      // flujo no descomprimible (imagen, dañado): se ignora
    }
    if (usado >= MAX_INFLADO) throw new EvidenciaInvalida('El PDF es demasiado complejo. Guárdalo de nuevo como PDF e intenta otra vez.');
  }
  return out;
}

export function revisarPdf(b: Uint8Array): void {
  const crudo = new TextDecoder('latin1').decode(b);
  if (!/%%EOF\s*$/.test(crudo.slice(-1024))) throw new EvidenciaInvalida('El PDF está incompleto o dañado.');
  const texto = normalizarNombres(crudo);
  if (/\/Encrypt(?![A-Za-z])/.test(texto)) throw new EvidenciaInvalida('El PDF tiene contraseña. Guárdalo sin contraseña e intenta de nuevo.');
  const peligroso = PDF_PELIGROSO.test(texto) || flujosInflados(b, crudo).some((f) => PDF_PELIGROSO.test(normalizarNombres(f)));
  if (peligroso) throw new EvidenciaInvalida('Este PDF trae contenido activo y no se puede recibir. Guárdalo de nuevo como PDF (Imprimir → Guardar como PDF).');
}

/* ---------------- Entrada única ---------------- */

export interface EvidenciaLimpia { tipo: TipoEvidencia; bytes: Uint8Array; extension: 'jpg' | 'png' | 'pdf' }

export function prepararEvidencia(b: Uint8Array): EvidenciaLimpia {
  if (b.length === 0) throw new EvidenciaInvalida('El archivo está vacío.');
  if (b.length > MAX_BYTES_EVIDENCIA) throw new EvidenciaInvalida('El archivo pesa más de 10 MB.');
  const tipo = detectarTipo(b);
  if (tipo === 'image/jpeg') return { tipo, bytes: limpiarJpeg(b), extension: 'jpg' };
  if (tipo === 'image/png') return { tipo, bytes: limpiarPng(b), extension: 'png' };
  if (tipo === 'application/pdf') { revisarPdf(b); return { tipo, bytes: b, extension: 'pdf' }; }
  throw new EvidenciaInvalida('Solo se reciben fotos (JPG o PNG) o PDF.');
}

/** Nombre para mostrar: sin rutas, sin caracteres de control, corto y con la extensión real. */
export function nombreSeguro(original: string, extension: string): string {
  const base = (original.split(/[\\/]/).pop() ?? '')
    .normalize('NFC')
    .replace(/\.[^.]*$/, '')
    .replace(/[\p{Cc}\p{Cf}"<>|*?:]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return `${base || 'evidencia'}.${extension}`;
}
