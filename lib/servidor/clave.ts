import crypto from 'node:crypto';
import { argon2id, argon2Verify } from 'hash-wasm';

/**
 * Contraseñas con Argon2id (parámetros mínimos recomendados por OWASP: 19 MiB, t=2, p=1).
 * hash-wasm es WebAssembly puro: no depende de binarios nativos (.node), que el control de
 * aplicaciones de Windows bloquea, y funciona igual en el contenedor de producción.
 * Formato PHC estándar: $argon2id$v=19$m=19456,t=2,p=1$<sal>$<hash>
 */
export const hashClave = (clave: string): Promise<string> =>
  argon2id({
    password: clave,
    salt: crypto.randomBytes(16),
    parallelism: 1,
    iterations: 2,
    memorySize: 19_456,
    hashLength: 32,
    outputType: 'encoded',
  });

export async function verificarClave(hashGuardado: string, clave: string): Promise<boolean> {
  if (!hashGuardado.startsWith('$argon2id$')) return false;
  try {
    return await argon2Verify({ password: clave, hash: hashGuardado });
  } catch {
    return false;
  }
}
