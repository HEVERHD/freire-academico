import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Almacenamiento privado de archivos (evidencias de tareas). Nunca se sirve directo al navegador:
 * siempre pasa por una ruta que primero verifica sesión y permiso (RLS) — ver app/api/tareas/archivos.
 *
 * - Producción (ALMACEN=gcs): bucket privado de Google Cloud Storage (acceso uniforme, sin acceso
 *   público, cifrado en reposo — idealmente con llave de KMS por defecto en el bucket). La app usa la
 *   cuenta de servicio de Cloud Run a través del servidor de metadatos: sin llaves en archivos.
 * - Desarrollo: una carpeta local (.almacen/, ignorada por git), con la misma interfaz.
 */
export interface Almacen {
  guardar(clave: string, bytes: Uint8Array, tipo: string): Promise<void>;
  leer(clave: string): Promise<Uint8Array | null>;
  borrar(clave: string): Promise<void>;
}

// Las claves las genera el servidor (tareas/<uuid>/<uuid>.<ext>); igual se validan antes de tocar disco o red.
const CLAVE = /^tareas\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|pdf)$/;
function validar(clave: string) {
  if (!CLAVE.test(clave)) throw new Error('Clave de almacenamiento inválida');
}

/* ---------- Carpeta local (desarrollo y pruebas) ---------- */
export function almacenLocal(raiz: string): Almacen {
  const ruta = (clave: string) => {
    validar(clave);
    const p = path.resolve(raiz, clave);
    if (!p.startsWith(path.resolve(raiz) + path.sep)) throw new Error('Clave fuera del almacén');
    return p;
  };
  return {
    async guardar(clave, bytes) {
      const p = ruta(clave);
      await mkdir(path.dirname(p), { recursive: true });
      await writeFile(p, bytes, { flag: 'wx' }); // nunca sobrescribe
    },
    async leer(clave) {
      try { return new Uint8Array(await readFile(ruta(clave))); }
      catch (e) { if ((e as { code?: string }).code === 'ENOENT') return null; throw e; }
    },
    async borrar(clave) { await rm(ruta(clave), { force: true }); },
  };
}

/* ---------- Google Cloud Storage (producción) ---------- */
let token: { valor: string; vence: number } | null = null;

async function tokenGcp(): Promise<string> {
  if (token && token.vence > Date.now() + 60_000) return token.valor;
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
    headers: { 'Metadata-Flavor': 'Google' },
    cache: 'no-store',
  });
  if (!r.ok) throw new Error(`Metadatos GCP: ${r.status}`);
  const j = (await r.json()) as { access_token: string; expires_in: number };
  token = { valor: j.access_token, vence: Date.now() + j.expires_in * 1000 };
  return token.valor;
}

export function almacenGcs(bucket: string): Almacen {
  if (!/^[a-z0-9][a-z0-9._-]{1,220}[a-z0-9]$/.test(bucket)) throw new Error('Nombre de bucket inválido');
  const objeto = (clave: string) => { validar(clave); return encodeURIComponent(clave); };
  const base = `https://storage.googleapis.com/storage/v1/b/${bucket}/o`;
  return {
    async guardar(clave, bytes, tipo) {
      const nombre = objeto(clave);
      // ifGenerationMatch=0: falla si ya existe (nunca sobrescribe)
      const r = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=media&ifGenerationMatch=0&name=${nombre}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await tokenGcp()}`, 'Content-Type': tipo },
        body: bytes as BodyInit,
        cache: 'no-store',
      });
      if (!r.ok) throw new Error(`GCS guardar: ${r.status}`);
    },
    async leer(clave) {
      const r = await fetch(`${base}/${objeto(clave)}?alt=media`, { headers: { Authorization: `Bearer ${await tokenGcp()}` }, cache: 'no-store' });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`GCS leer: ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    },
    async borrar(clave) {
      const r = await fetch(`${base}/${objeto(clave)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${await tokenGcp()}` }, cache: 'no-store' });
      if (!r.ok && r.status !== 404) throw new Error(`GCS borrar: ${r.status}`);
    },
  };
}

let actual: Almacen | undefined;

export function almacen(): Almacen {
  if (actual) return actual;
  if (process.env.ALMACEN === 'gcs') {
    const bucket = process.env.ALMACEN_BUCKET;
    if (!bucket) throw new Error('Falta ALMACEN_BUCKET');
    return (actual = almacenGcs(bucket));
  }
  if (process.env.NODE_ENV === 'production' && process.env.ALMACEN !== 'local') {
    // En producción no se guardan datos de menores en el disco del contenedor por accidente.
    throw new Error('Configura ALMACEN=gcs y ALMACEN_BUCKET en producción');
  }
  // turbopackIgnore: ruta solo de ejecución; sin la marca, el build rastrea e incluye todo el proyecto.
  return (actual = almacenLocal(path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.ALMACEN_DIR ?? '.almacen')));
}
