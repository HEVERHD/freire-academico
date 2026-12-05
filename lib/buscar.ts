/** Búsqueda tolerante: sin tildes, sin mayúsculas y por palabras en cualquier orden ("gonzalez mar" encuentra "María González"). */
export const normalizar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function coincide(texto: string, consulta: string): boolean {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const n = normalizar(texto);
  return palabras.every((p) => n.includes(p));
}
