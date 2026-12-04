import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { gruposDeHojas, leerListaRapida, sugerirCurso } from '../lib/importar.ts';
import { ErrorXlsx, leerXlsx } from '../lib/xlsx.ts';

// Excel armado a mano con nombres inventados, con la forma de los listados reales:
// títulos arriba, una columna de nombres numerados y dos cursos en la misma pestaña.

/** ZIP mínimo (sin CRC: el lector no lo usa). method 8 = deflate, 0 = sin comprimir. */
function zip(archivos: Record<string, string>, sinComprimir: string[] = []): ArrayBuffer {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let offset = 0;
  for (const [nombre, texto] of Object.entries(archivos)) {
    const crudo = Buffer.from(texto, 'utf-8');
    const metodo = sinComprimir.includes(nombre) ? 0 : 8;
    const datos = metodo === 8 ? deflateRawSync(crudo) : crudo;
    const n = Buffer.from(nombre, 'utf-8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(metodo, 8);
    local.writeUInt32LE(datos.length, 18); local.writeUInt32LE(crudo.length, 22); local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(metodo, 10);
    central.writeUInt32LE(datos.length, 20); central.writeUInt32LE(crudo.length, 24); central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(offset, 42);
    locales.push(local, n, datos);
    centrales.push(central, n);
    offset += 30 + n.length + datos.length;
  }
  const dir = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(Object.keys(archivos).length, 8); fin.writeUInt16LE(Object.keys(archivos).length, 10);
  fin.writeUInt32LE(dir.length, 12); fin.writeUInt32LE(offset, 16);
  const b = Buffer.concat([...locales, dir, fin]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
}

const compartidos = ['Grado: 10 y 11', 'Docente: Profe Prueba', 'NOMBRE DE ESTUDIANTE', '01. LauraSofia Gil Mora', '02. Pedro Paz Rey', '01 Ana Ríos Paz', '02. Tomás Gil &amp; Paz'];
const celdaS = (ref: string, i: number) => `<c r="${ref}" t="s"><v>${i}</v></c>`;

const LIBRO = zip({
  'xl/workbook.xml': `<workbook><sheets><sheet name="10 y 11" sheetId="1" r:id="rId1"/><sheet name="4A" sheetId="2" r:id="rId2"/><sheet name="Oculta" sheetId="3" state="hidden" r:id="rId3"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/><Relationship Id="rId3" Target="worksheets/sheet3.xml"/></Relationships>`,
  'xl/sharedStrings.xml': `<sst>${compartidos.map((t) => `<si><t xml:space="preserve">${t}</t></si>`).join('')}</sst>`,
  'xl/worksheets/sheet1.xml': `<worksheet><sheetData>
    <row r="3">${celdaS('A3', 0)}</row><row r="4">${celdaS('A4', 1)}</row><row r="5"/>
    <row r="8">${celdaS('A8', 2)}<c r="D8" s="2"/></row>
    <row r="9">${celdaS('A9', 3)}</row><row r="10">${celdaS('A10', 4)}</row>
    <row r="11">${celdaS('A11', 5)}</row><row r="12">${celdaS('A12', 6)}</row>
  </sheetData></worksheet>`,
  'xl/worksheets/sheet2.xml': `<worksheet><sheetData>
    <row r="1"><c r="A1"><v>1</v></c><c r="B1" t="inlineStr"><is><r><t>Leo </t></r><r><t>Paz Gil</t></r></is></c></row>
    <row r="2"><c r="A2"><v>2</v></c><c r="B2" t="str"><v>Eva Sol Rey</v></c></row>
  </sheetData></worksheet>`,
  'xl/worksheets/sheet3.xml': `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>No debe salir</t></is></c></row></sheetData></worksheet>`,
}, ['xl/worksheets/sheet2.xml']);

test('lee todas las pestañas visibles, con textos compartidos, en línea y sin comprimir', async () => {
  const hojas = await leerXlsx(LIBRO);
  assert.deepEqual(hojas.map((h) => h.nombre), ['10 y 11', '4A']);
  assert.equal(hojas[0].filas.length, 7);
  assert.deepEqual(hojas[0].filas[0], { numero: 3, celdas: ['Grado: 10 y 11'] });
  assert.equal(hojas[0].filas.at(-1)!.celdas[0], '02. Tomás Gil & Paz');
  assert.deepEqual(hojas[1].filas.map((f) => f.celdas), [['1', 'Leo Paz Gil'], ['2', 'Eva Sol Rey']]);
});

test('parte la pestaña cuando la numeración vuelve a empezar y sugiere el curso', async () => {
  const grupos = gruposDeHojas(await leerXlsx(LIBRO));
  assert.equal(grupos.length, 3);
  assert.deepEqual(grupos.map((g) => [g.hoja, g.parte, g.partes, g.lineas.length]), [['10 y 11', 1, 2, 2], ['10 y 11', 2, 2, 2], ['4A', 1, 1, 2]]);
  assert.equal(grupos[0].pista, 'Grado: 10 y 11 · Docente: Profe Prueba');

  const cursos = [{ id: 'a', nombre: '4° A' }, { id: 'b', nombre: '10° A' }, { id: 'c', nombre: '11° A' }];
  assert.equal(sugerirCurso(grupos[2], cursos)?.id, 'a');
  assert.equal(sugerirCurso(grupos[0], cursos), undefined); // "10 y 11": lo decide la persona

  const filas = leerListaRapida(grupos[0].lineas.join('\n'));
  assert.deepEqual(filas.map((f) => `${f.nombres} | ${f.apellidos}`), ['Laura Sofia | Gil Mora', 'Pedro | Paz Rey']);
});

test('rechaza lo que no es un .xlsx', async () => {
  await assert.rejects(leerXlsx(new TextEncoder().encode('hola, no soy un excel').buffer as ArrayBuffer), ErrorXlsx);
  await assert.rejects(leerXlsx(zip({ 'otra/cosa.txt': 'x' })), /no es un Excel/);
});
