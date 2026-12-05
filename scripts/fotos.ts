/**
 * Optimiza las fotos del colegio para la landing: de fotos-originales/ (fuera de git) a public/fotos/.
 * Cada foto sale en dos tamaños (nombre-800.jpg y nombre-1600.jpg), sin metadatos (GPS, cámara, fecha)
 * y sin ampliar las que son más pequeñas.
 *
 *   npm run fotos                                  → procesa las originales que aún no están en public/fotos
 *   npm run fotos -- comunidad-video --recorte-abajo 9
 *   npm run fotos -- comunidad-dia --difuminar 40,560,120,60 --difuminar 290,540,90,60
 *
 * --recorte-abajo P   quita el P % inferior (marcas de agua del celular, p. ej. «REDMI NOTE 13»).
 * --difuminar x,y,a,h difumina un rectángulo en píxeles de la ORIGINAL (nombres en cartelitos, placas…).
 *                     Se puede repetir. Nada de datos personales de estudiantes en fotos públicas.
 *
 * Nombres: solo minúsculas, números y guiones; el orden alfabético decide el orden en la landing
 * (la primera es la portada).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp'; // viene con Next (optimizador de imágenes); no es dependencia propia

const ORIGINALES = path.join(process.cwd(), 'fotos-originales');
const SALIDA = path.join(process.cwd(), 'public', 'fotos');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'recorte-abajo': { type: 'string' },
    difuminar: { type: 'string', multiple: true },
  },
});

const nombres = positionals.length
  ? positionals
  : fs
      .readdirSync(ORIGINALES)
      .filter((f) => /\.jpe?g$/i.test(f))
      .map((f) => f.replace(/\.jpe?g$/i, ''))
      .filter((n) => !fs.existsSync(path.join(SALIDA, `${n}-1600.jpg`)));

if (!nombres.length) {
  console.log('No hay fotos nuevas en fotos-originales/.');
  process.exit(0);
}

for (const nombre of nombres) {
  if (!/^[a-z0-9-]+$/.test(nombre)) throw new Error(`Nombre no válido: «${nombre}» (solo minúsculas, números y guiones).`);
  const original = ['.jpg', '.jpeg'].map((ext) => path.join(ORIGINALES, nombre + ext)).find((f) => fs.existsSync(f));
  if (!original) throw new Error(`No existe fotos-originales/${nombre}.jpg`);

  // Orientación EXIF aplicada; a partir de aquí se trabaja sin metadatos.
  let imagen = await sharp(original).rotate().toBuffer();
  const { width = 0, height = 0 } = await sharp(imagen).metadata();

  for (const zona of values.difuminar ?? []) {
    const [left, top, w, h] = zona.split(',').map(Number);
    if ([left, top, w, h].some((n) => !Number.isFinite(n))) throw new Error(`--difuminar espera x,y,ancho,alto: «${zona}»`);
    const parche = await sharp(imagen).extract({ left: left!, top: top!, width: w!, height: h! }).blur(18).toBuffer();
    imagen = await sharp(imagen).composite([{ input: parche, left: left!, top: top! }]).toBuffer();
  }

  const recorte = Number(values['recorte-abajo'] ?? 0);
  if (recorte > 0) {
    imagen = await sharp(imagen).extract({ left: 0, top: 0, width, height: Math.round(height * (1 - recorte / 100)) }).toBuffer();
  }

  for (const ancho of [800, 1600]) {
    const info = await sharp(imagen)
      .resize({ width: ancho, withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true, progressive: true })
      .toFile(path.join(SALIDA, `${nombre}-${ancho}.jpg`));
    console.log(`${nombre}-${ancho}.jpg  ${info.width}×${info.height}  ${Math.round(info.size / 1024)} KB`);
  }
}
