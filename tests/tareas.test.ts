import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { coincide } from '../lib/buscar.ts';
import { detectarTipo, EvidenciaInvalida, limpiarJpeg, limpiarPng, nombreSeguro, prepararEvidencia, revisarPdf } from '../lib/evidencia.ts';
import { puede, ROLES } from '../lib/permisos.ts';
import { EntregaSchema, RevisionSchema, TareaSchema } from '../lib/esquemas.ts';
import { getArchivoTarea, postArchivoTarea, type DepsTareasArchivos } from '../lib/servidor/api-tareas.ts';
import { almacenLocal } from '../lib/servidor/almacen.ts';
import { ErrorUsuario } from '../lib/servidor/acciones-core.ts';

/* ---------- Fixtures sintéticos (sin fotos reales) ---------- */
const seg = (marcador: number, datos: number[]) => [0xff, marcador, (datos.length + 2) >> 8, (datos.length + 2) & 0xff, ...datos];
const ascii = (t: string) => [...t].map((c) => c.charCodeAt(0));

/** APP1 Exif con Orientation=6 y una etiqueta GPS ficticia. */
function app1Exif(orientacion: number) {
  const tiff = [
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, // little endian
    0x02, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientacion, 0x00, 0x00, 0x00, // Orientation
    0x25, 0x88, 0x04, 0x00, 0x01, 0x00, 0x00, 0x00, 0x26, 0x00, 0x00, 0x00, // GPSInfo (ficticio)
    0x00, 0x00, 0x00, 0x00,
    ...ascii('GPS-SECRETO-10.39N'),
  ];
  return seg(0xe1, [...ascii('Exif'), 0, 0, ...tiff]);
}

const jpeg = (orientacion = 6) =>
  Uint8Array.from([
    0xff, 0xd8,
    ...seg(0xe0, [...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...app1Exif(orientacion),
    ...seg(0xe1, ascii('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>autor</x:xmpmeta>')),
    ...seg(0xed, ascii('Photoshop 3.0 IPTC')),
    ...seg(0xfe, ascii('comentario privado')),
    ...seg(0xdb, new Array(65).fill(1)),
    0xff, 0xda, 0x00, 0x08, 1, 2, 3, 4, 5, 6, 0x11, 0x22, 0xff, 0xd9,
  ]);

const texto = (b: Uint8Array) => new TextDecoder('latin1').decode(b);

function chunk(tipo: string, datos: number[]) {
  const l = datos.length;
  return [(l >>> 24) & 255, (l >>> 16) & 255, (l >>> 8) & 255, l & 255, ...ascii(tipo), ...datos, 0, 0, 0, 0];
}
const png = () =>
  Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk('IHDR', new Array(13).fill(0)), ...chunk('tEXt', ascii('Author\0Persona')), ...chunk('eXIf', ascii('MM\0*GPS')), ...chunk('IDAT', [1, 2, 3]), ...chunk('IEND', [])]);

const pdf = (cuerpo: string) => new TextEncoder().encode(`%PDF-1.7\n${cuerpo}\ntrailer<<>>\n%%EOF\n`);

/* ---------- Evidencias ---------- */

test('el tipo se decide por la firma, no por la extensión', () => {
  assert.equal(detectarTipo(jpeg()), 'image/jpeg');
  assert.equal(detectarTipo(png()), 'image/png');
  assert.equal(detectarTipo(pdf('1 0 obj<<>>endobj')), 'application/pdf');
  assert.equal(detectarTipo(new TextEncoder().encode('<html><script>')), null);
  assert.throws(() => prepararEvidencia(new TextEncoder().encode('MZ ejecutable')), EvidenciaInvalida);
  assert.throws(() => prepararEvidencia(new Uint8Array()), EvidenciaInvalida);
  assert.throws(() => prepararEvidencia(new Uint8Array(10 * 1024 * 1024 + 1)), /10 MB/);
});

test('JPEG: se quitan EXIF/GPS, XMP, IPTC y comentarios; se conserva la orientación y la imagen', () => {
  const original = jpeg(6);
  const limpio = limpiarJpeg(original);
  const t = texto(limpio);
  assert.ok(!t.includes('GPS-SECRETO'), 'GPS eliminado');
  assert.ok(!t.includes('xmpmeta'), 'XMP eliminado');
  assert.ok(!t.includes('IPTC'), 'IPTC eliminado');
  assert.ok(!t.includes('comentario privado'), 'comentario eliminado');
  assert.ok(t.includes('JFIF'), 'JFIF se conserva');
  // orientación reescrita (big endian, etiqueta 0x0112, valor 6)
  assert.ok(t.includes('Exif'));
  const i = limpio.findIndex((_, k) => limpio[k] === 0x01 && limpio[k + 1] === 0x12 && limpio[k + 2] === 0x00 && limpio[k + 3] === 0x03);
  assert.ok(i > 0);
  assert.equal(limpio[i + 9], 6);
  // datos de imagen intactos al final
  assert.deepEqual([...limpio.slice(-14)], [...original.slice(-14)]);
  // orientación normal: sin bloque Exif
  assert.ok(!texto(limpiarJpeg(jpeg(1))).includes('Exif'));
  // dañado
  assert.throws(() => limpiarJpeg(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x50, 1])), EvidenciaInvalida);
});

test('PNG: se quitan textos y EXIF', () => {
  const t = texto(limpiarPng(png()));
  assert.ok(!t.includes('Persona'));
  assert.ok(!t.includes('eXIf'));
  assert.ok(t.includes('IDAT') && t.includes('IEND'));
  assert.throws(() => limpiarPng(png().slice(0, 40)), EvidenciaInvalida);
});

test('PDF: se rechaza contenido activo, también escondido o comprimido', () => {
  assert.doesNotThrow(() => revisarPdf(pdf('1 0 obj<</Type/Catalog/OpenAction[3 0 R /FitH null]>>endobj')));
  assert.throws(() => revisarPdf(pdf('1 0 obj<</S/JavaScript/JS(app.alert(1))>>endobj')), /contenido activo/);
  assert.throws(() => revisarPdf(pdf('1 0 obj<</S/J#61vaScript>>endobj')), /contenido activo/);
  assert.throws(() => revisarPdf(pdf('1 0 obj<</S/Launch/F(cmd.exe)>>endobj')), /contenido activo/);
  assert.throws(() => revisarPdf(pdf('1 0 obj<</EmbeddedFiles 2 0 R>>endobj')), /contenido activo/);
  const oculto = Buffer.from(deflateSync(Buffer.from('<</S/JavaScript/JS(x)>>'))).toString('latin1');
  const conFlujo = new Uint8Array(Buffer.from(`%PDF-1.7\n1 0 obj<</Type/ObjStm/Filter/FlateDecode/Length 9>>stream\n${oculto}\nendstream endobj\n%%EOF\n`, 'latin1'));
  assert.throws(() => revisarPdf(conFlujo), /contenido activo/);
  assert.throws(() => revisarPdf(pdf('1 0 obj<</Encrypt 5 0 R>>endobj')), /contraseña/);
  assert.throws(() => revisarPdf(new TextEncoder().encode('%PDF-1.7\n1 0 obj')), /incompleto/);
});

test('nombre mostrado: sin rutas ni caracteres raros, con la extensión real', () => {
  assert.equal(nombreSeguro('C:\\fotos\\Página 1.JPEG', 'jpg'), 'Página 1.jpg');
  assert.equal(nombreSeguro('../../etc/passwd', 'pdf'), 'passwd.pdf');
  assert.equal(nombreSeguro('tarea".exe', 'png'), 'tarea.png');
  assert.equal(nombreSeguro('\u202Egpj.exe', 'jpg'), 'gpj.jpg');
  assert.equal(nombreSeguro('', 'pdf'), 'evidencia.pdf');
});

test('almacén local: claves validadas, sin sobrescribir ni salir de la carpeta', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'almacen-'));
  try {
    const a = almacenLocal(dir);
    const clave = `tareas/${crypto.randomUUID()}/${crypto.randomUUID()}.jpg`;
    await a.guardar(clave, Uint8Array.from([1, 2, 3]), 'image/jpeg');
    assert.deepEqual([...(await a.leer(clave))!], [1, 2, 3]);
    await assert.rejects(a.guardar(clave, Uint8Array.from([9]), 'image/jpeg'));
    await assert.rejects(a.leer('../../secreto.txt'));
    await assert.rejects(a.guardar('tareas/x/../../y.jpg', Uint8Array.from([1]), 'image/jpeg'));
    await a.borrar(clave);
    assert.equal(await a.leer(clave), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

/* ---------- Permisos y esquemas ---------- */

test('tareas: docentes y directivos asignan; familias entregan; todos ven', () => {
  for (const rol of ROLES) {
    const staff = rol === 'DIRECTIVO' || rol === 'DOCENTE';
    assert.equal(puede(rol, 'tareas:asignar'), staff, rol);
    assert.equal(puede(rol, 'tareas:entregar'), !staff, rol);
    assert.equal(puede(rol, 'tareas:ver'), true, rol);
  }
});

test('esquemas de tareas', () => {
  const id = crypto.randomUUID();
  const base = { estudianteIds: [id], titulo: 'Taller 1', instrucciones: 'Hacer', fechaLimite: '2026-12-10' };
  assert.ok(TareaSchema.safeParse(base).success);
  assert.ok(!TareaSchema.safeParse({ ...base, estudianteIds: [] }).success);
  assert.ok(!TareaSchema.safeParse({ ...base, fechaFalta: '2026-12-11' }).success);
  assert.ok(!TareaSchema.safeParse({ ...base, autorId: 'otro' }).success); // strict: el autor sale de la sesión
  assert.ok(RevisionSchema.safeParse({ id, decision: 'APROBAR' }).success);
  assert.ok(!RevisionSchema.safeParse({ id, decision: 'DEVOLVER' }).success); // devolver exige explicar qué corregir
  assert.ok(RevisionSchema.safeParse({ id, decision: 'DEVOLVER', comentario: 'Falta el punto 3' }).success);
  assert.ok(EntregaSchema.safeParse({ id }).success);
});

test('búsqueda sin tildes y por palabras en cualquier orden', () => {
  assert.ok(coincide('Pérez Gómez, Ana María', 'gomez ana'));
  assert.ok(coincide('Pérez Gómez, Ana María EST-2026-0001', '0001'));
  assert.ok(!coincide('Pérez Gómez, Ana María', 'luis'));
  assert.ok(coincide('cualquiera', '   '));
});

/* ---------- Rutas de archivos ---------- */

const yo = { id: 'u1', nombre: 'Acudiente', email: 'a@prueba.test', rol: 'ACUDIENTE' as const };
const deps = (over: Partial<DepsTareasArchivos> = {}): DepsTareasArchivos => ({
  usuario: async () => yo,
  limite: () => true,
  subir: async () => ({ id: crypto.randomUUID(), nombre: 'f.jpg', tipo: 'image/jpeg', tamano: 3, intento: 1, fecha: '' }),
  leer: async () => ({ bytes: Uint8Array.from([1, 2, 3]), nombre: 'Página 1.jpg', tipo: 'image/jpeg' }),
  ...over,
});
const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request('http://local.test/api/tareas/x/archivos', { method: 'POST', body, headers: { origin: 'http://local.test', ...headers } });

test('subir evidencia: 401, 403 por rol y por origen, 413, 415 y 201', async () => {
  const t = crypto.randomUUID();
  assert.equal((await postArchivoTarea(post('x'), t, deps({ usuario: async () => null }))).status, 401);
  assert.equal((await postArchivoTarea(post('x'), t, deps({ usuario: async () => ({ ...yo, rol: 'DOCENTE' }) }))).status, 403);
  assert.equal((await postArchivoTarea(post('x', { origin: 'https://malo.example' }), t, deps())).status, 403);
  assert.equal((await postArchivoTarea(post('x'), 'no-uuid', deps())).status, 400);
  assert.equal((await postArchivoTarea(post(new Uint8Array(10 * 1024 * 1024 + 70 * 1024)), t, deps())).status, 413);
  const r415 = await postArchivoTarea(post('x'), t, deps({ subir: async () => { throw new ErrorUsuario('Solo se reciben fotos (JPG o PNG) o PDF.'); } }));
  assert.equal(r415.status, 415);
  assert.equal(r415.headers.get('content-type'), 'application/problem+json');
  const r500 = await postArchivoTarea(post('x'), t, deps({ subir: async () => { throw new Error('detalle interno'); } }));
  assert.equal(r500.status, 500);
  assert.ok(!(await r500.text()).includes('detalle interno'));
  assert.equal((await postArchivoTarea(post('x', { 'x-nombre-archivo': encodeURIComponent('foto 1.jpg') }), t, deps())).status, 201);
});

test('ver evidencia: 404 si no le corresponde; cabeceras seguras', async () => {
  const a = crypto.randomUUID();
  const get = () => new Request(`http://local.test/api/tareas/archivos/${a}`);
  assert.equal((await getArchivoTarea(get(), a, deps({ usuario: async () => null }))).status, 401);
  assert.equal((await getArchivoTarea(get(), a, deps({ leer: async () => null }))).status, 404);
  const r = await getArchivoTarea(get(), a, deps());
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  assert.match(r.headers.get('content-security-policy')!, /sandbox/);
  assert.match(r.headers.get('content-disposition')!, /^inline; filename="P_gina 1.jpg"; filename\*=UTF-8''P%C3%A1gina%201.jpg$/);
});
