import { domainToASCII } from 'node:url';

/**
 * Normaliza un correo: minúsculas y dominio en Punycode (IDN → ASCII), para que
 * "ana@Ñandú.co" y "ana@xn--and-6ma2c.co" sean la misma cuenta. Devuelve null si no es válido.
 */
export function normalizarCorreo(entrada: string): string | null {
  const limpio = entrada.trim();
  const at = limpio.lastIndexOf('@');
  if (at < 1 || at === limpio.length - 1) return null;
  const local = limpio.slice(0, at).toLowerCase();
  const dominio = domainToASCII(limpio.slice(at + 1).toLowerCase());
  if (!dominio || !dominio.includes('.')) return null;
  return `${local}@${dominio}`;
}
