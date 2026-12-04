/**
 * Lector mínimo de archivos .xlsx, sin dependencias: un .xlsx es un ZIP con XML adentro.
 * Usa DecompressionStream (navegadores actuales y Node 18+), así el archivo se lee en el
 * navegador y no viaja al servidor. Solo extrae el texto de las celdas, hoja por hoja.
 *
 * Límites contra archivos maliciosos (zip bomb): tamaño del archivo y del contenido descomprimido.
 */

export interface Hoja {
  nombre: string;
  /** Filas en orden; cada una con el texto de sus celdas no vacías, de izquierda a derecha */
  filas: { numero: number; celdas: string[] }[];
}

export class ErrorXlsx extends Error {}

const MAX_ARCHIVO = 5 * 1024 * 1024;
const MAX_DESCOMPRIMIDO = 40 * 1024 * 1024;

/* ═════════════ ZIP ═════════════ */

interface Entrada { nombre: string; metodo: number; comprimido: number; offsetLocal: number }

function entradasZip(buf: Uint8Array): Map<string, Entrada> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // Fin del directorio central: firma 0x06054b50, buscada desde el final (puede haber comentario).
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65_535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) throw new ErrorXlsx('El archivo no es un Excel (.xlsx) válido.');
  const total = dv.getUint16(fin + 10, true);
  let p = dv.getUint32(fin + 16, true);
  const r = new Map<string, Entrada>();
  for (let k = 0; k < total; k++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) throw new ErrorXlsx('El archivo está dañado.');
    const metodo = dv.getUint16(p + 10, true);
    const comprimido = dv.getUint32(p + 20, true);
    const largoNombre = dv.getUint16(p + 28, true);
    const largoExtra = dv.getUint16(p + 30, true);
    const largoComentario = dv.getUint16(p + 32, true);
    const offsetLocal = dv.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + largoNombre));
    r.set(nombre, { nombre, metodo, comprimido, offsetLocal });
    p += 46 + largoNombre + largoExtra + largoComentario;
  }
  return r;
}

async function leerEntrada(buf: Uint8Array, e: Entrada, presupuesto: { restante: number }): Promise<string> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(e.offsetLocal, true) !== 0x04034b50) throw new ErrorXlsx('El archivo está dañado.');
  const inicio = e.offsetLocal + 30 + dv.getUint16(e.offsetLocal + 26, true) + dv.getUint16(e.offsetLocal + 28, true);
  const datos = buf.subarray(inicio, inicio + e.comprimido);
  if (e.metodo === 0) {
    presupuesto.restante -= datos.length;
    if (presupuesto.restante < 0) throw new ErrorXlsx('El archivo es demasiado grande.');
    return new TextDecoder().decode(datos);
  }
  if (e.metodo !== 8) throw new ErrorXlsx('El archivo usa una compresión no soportada.');
  const flujo = new Blob([datos.slice()]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const lector = flujo.getReader();
  const partes: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    presupuesto.restante -= value.length;
    if (presupuesto.restante < 0) { await lector.cancel(); throw new ErrorXlsx('El archivo es demasiado grande.'); }
    partes.push(value);
  }
  const total = partes.reduce((s, x) => s + x.length, 0);
  const todo = new Uint8Array(total);
  let o = 0;
  for (const x of partes) { todo.set(x, o); o += x.length; }
  return new TextDecoder().decode(todo);
}

/* ═════════════ XML ═════════════ */

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const decodificar = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTIDADES[e.toLowerCase()]);

const atributo = (etiqueta: string, nombre: string) => {
  const m = etiqueta.match(new RegExp(`\\s${nombre}="([^"]*)"`));
  return m ? decodificar(m[1]) : undefined;
};

/** Texto de un <si> o <is>: concatena todos sus <t> (incluye texto con formato enriquecido). */
const textoDe = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decodificar(m[1])).join('');

export function leerTextosCompartidos(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]));
}

/** Índice de columna desde la referencia de celda: "A8" → 0, "C3" → 2, "AA1" → 26. */
const columna = (ref: string) => [...(ref.match(/^[A-Z]+/)?.[0] ?? 'A')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function leerHojaXml(xml: string, compartidos: string[]): Hoja['filas'] {
  const filas: Hoja['filas'] = [];
  for (const f of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    if (!f[2]) continue; // fila vacía <row/>
    const numero = Number(atributo(f[1], 'r') ?? filas.length + 1);
    const celdas: { col: number; texto: string }[] = [];
    for (const c of f[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tipo = atributo(c[1], 't');
      const cuerpo = c[2] ?? '';
      let texto: string;
      if (tipo === 'inlineStr') texto = textoDe(cuerpo);
      else {
        const v = cuerpo.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        if (v === undefined) continue;
        texto = tipo === 's' ? compartidos[Number(v)] ?? '' : decodificar(v);
      }
      texto = texto.replace(/\s+/g, ' ').trim();
      if (texto) celdas.push({ col: columna(atributo(c[1], 'r') ?? 'A'), texto });
    }
    if (celdas.length) filas.push({ numero, celdas: celdas.sort((a, b) => a.col - b.col).map((x) => x.texto) });
  }
  return filas;
}

/* ═════════════ Libro ═════════════ */

export async function leerXlsx(archivo: ArrayBuffer): Promise<Hoja[]> {
  if (archivo.byteLength > MAX_ARCHIVO) throw new ErrorXlsx('El archivo pesa más de 5 MB.');
  const buf = new Uint8Array(archivo);
  const zip = entradasZip(buf);
  const presupuesto = { restante: MAX_DESCOMPRIMIDO };
  const leer = async (ruta: string) => { const e = zip.get(ruta); return e ? leerEntrada(buf, e, presupuesto) : null; };

  const libro = await leer('xl/workbook.xml');
  if (!libro) throw new ErrorXlsx('El archivo no es un Excel (.xlsx) válido. Si es .xls antiguo, ábrelo y guárdalo como .xlsx.');
  const relaciones = (await leer('xl/_rels/workbook.xml.rels')) ?? '';
  const destinos = new Map([...relaciones.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [atributo(m[0], 'Id'), atributo(m[0], 'Target')]));
  const compartidos = leerTextosCompartidos((await leer('xl/sharedStrings.xml')) ?? '');

  const hojas: Hoja[] = [];
  for (const m of libro.matchAll(/<sheet\b[^>]*>/g)) {
    const nombre = atributo(m[0], 'name') ?? `Hoja ${hojas.length + 1}`;
    if (atributo(m[0], 'state') === 'hidden' || atributo(m[0], 'state') === 'veryHidden') continue;
    let destino = destinos.get(atributo(m[0], 'r:id')) ?? '';
    destino = destino.startsWith('/') ? destino.slice(1) : `xl/${destino.replace(/^\.\//, '')}`;
    const xml = await leer(destino);
    if (xml) hojas.push({ nombre, filas: leerHojaXml(xml, compartidos) });
  }
  return hojas;
}
