import fs from 'node:fs';
import path from 'node:path';

/**
 * Fotos del colegio en public/fotos (con autorización; el repositorio es PRIVADO). Cada foto en dos tamaños:
 * nombre-800.jpg y nombre-1600.jpg, sin metadatos (los originales quedan en fotos-originales/, fuera de git).
 * Si no hay fotos, las páginas usan el diseño sin fotos.
 */
export function fotosLocales(): string[] {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), 'public', 'fotos'))
      .filter((f) => /^[a-z0-9-]+-1600\.jpg$/.test(f))
      .map((f) => f.replace(/-1600\.jpg$/, ''))
      .sort();
  } catch {
    return [];
  }
}
export const srcFoto = (base: string) => ({ src: `/fotos/${base}-1600.jpg`, srcSet: `/fotos/${base}-800.jpg 800w, /fotos/${base}-1600.jpg 1600w` });
