import { IdSchema } from '../esquemas.ts';
import { MAX_BYTES_EVIDENCIA } from '../evidencia-comun.ts';
import type { Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { autorizar, json, problema, type DepsBase } from './api.ts';
import type { ArchivoVista } from './tareas.ts';

/**
 * Rutas de evidencias (subir una foto/PDF y verla). Núcleo sin Next ni Prisma (se inyectan) para probar
 * 401/403/404/413/415 sin base de datos. Identidad desde la sesión; permiso por objeto en tareas.ts + RLS.
 */
export interface DepsTareasArchivos extends DepsBase {
  subir: (u: Usuario, tareaId: string, nombre: string, bytes: Uint8Array) => Promise<ArchivoVista>;
  leer: (u: Usuario, archivoId: string) => Promise<{ bytes: Uint8Array; nombre: string; tipo: string } | null>;
  registrar?: (e: unknown) => void;
}

// Margen para la cabecera; el archivo en sí se valida por tamaño al limpiar.
const MAX_CUERPO = MAX_BYTES_EVIDENCIA + 64 * 1024;

/** Lee el cuerpo sin pasar del tope (no confía en Content-Length). */
async function leerConTope(req: Request, tope: number): Promise<Uint8Array | null> {
  const declarado = Number(req.headers.get('content-length') ?? '0');
  if (declarado > tope) return null;
  if (!req.body) return new Uint8Array();
  const lector = req.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.length;
    if (total > tope) { await lector.cancel(); return null; }
    partes.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}

/** POST /api/tareas/:id/archivos — cuerpo = bytes del archivo; nombre en X-Nombre-Archivo (codificado). */
export async function postArchivoTarea(req: Request, tareaId: string, deps: DepsTareasArchivos): Promise<Response> {
  const u = await autorizar(req, deps, 'tareas:entregar', true);
  if (u instanceof Response) return u;
  if (!IdSchema.safeParse(tareaId).success) return problema(400, 'Identificador inválido');
  let nombre = 'evidencia';
  try { nombre = decodeURIComponent(req.headers.get('x-nombre-archivo') ?? 'evidencia').slice(0, 200); } catch { /* nombre por defecto */ }
  const bytes = await leerConTope(req, MAX_CUERPO);
  if (!bytes) return problema(413, 'Archivo muy pesado', 'Cada archivo puede pesar hasta 10 MB.');
  if (bytes.length === 0) return problema(400, 'Archivo vacío');
  try {
    return json({ archivo: await deps.subir(u, tareaId, nombre, bytes) }, 201);
  } catch (e) {
    if (e instanceof ErrorUsuario) {
      const status = e.codigo === 400 && /Solo se reciben/.test(e.message) ? 415 : e.codigo;
      return problema(status, 'No se pudo recibir el archivo', e.message);
    }
    deps.registrar?.(e);
    return problema(500, 'No se pudo guardar el archivo', 'Intenta de nuevo en un momento.');
  }
}

/** GET /api/tareas/archivos/:id — sirve la evidencia solo a quien puede ver la tarea. */
export async function getArchivoTarea(req: Request, archivoId: string, deps: DepsTareasArchivos): Promise<Response> {
  const u = await autorizar(req, deps, 'tareas:ver', false);
  if (u instanceof Response) return u;
  if (!IdSchema.safeParse(archivoId).success) return problema(400, 'Identificador inválido');
  let a;
  try { a = await deps.leer(u, archivoId); }
  catch (e) { deps.registrar?.(e); return problema(500, 'No se pudo abrir el archivo'); }
  // 404 también si existe pero no le corresponde: no se revela qué archivos existen.
  if (!a) return problema(404, 'Archivo no encontrado');
  const descargar = new URL(req.url).searchParams.get('descargar') === '1';
  const nombreAscii = a.nombre.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const esImagen = a.tipo.startsWith('image/');
  return new Response(a.bytes as BodyInit, {
    headers: {
      'Content-Type': a.tipo,
      'Content-Length': String(a.bytes.length),
      'Content-Disposition': `${descargar ? 'attachment' : 'inline'}; filename="${nombreAscii}"; filename*=UTF-8''${encodeURIComponent(a.nombre)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      // Imágenes: nada puede ejecutarse. PDF: el visor del navegador necesita abrirlo, pero sin red ni scripts de página.
      'Content-Security-Policy': esImagen ? "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" : "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'",
    },
  });
}
