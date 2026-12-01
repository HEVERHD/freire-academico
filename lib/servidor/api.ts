import { EstudianteNuevoSchema, IdSchema, type EstudianteNuevo } from '../esquemas.ts';
import { puede, type Accion, type Usuario } from '../permisos.ts';
import type { EstudianteVista } from './repositorio.ts';

/**
 * Núcleo de la API sin dependencias de Next, Prisma ni Better Auth (se inyectan),
 * para probar 401/403/404/400/429 sin base de datos.
 *
 * Reglas: identidad desde la sesión (nunca del cliente), permiso por acción según el rol,
 * permiso por objeto en el repositorio + RLS. Errores en RFC 9457 sin detalle interno.
 */
export interface DepsBase {
  usuario: (req: Request) => Promise<Usuario | null>;
  /** true si la clave todavía tiene cupo. */
  limite: (clave: string) => boolean;
  /** Origen público esperado (BETTER_AUTH_URL). */
  origenPublico?: string;
}

export interface DepsEstudiantes extends DepsBase {
  listar: (u: Usuario) => Promise<EstudianteVista[]>;
  obtener: (u: Usuario, id: string) => Promise<EstudianteVista | null>;
  crear: (u: Usuario, datos: EstudianteNuevo) => Promise<EstudianteVista>;
  /** true si el error es "el curso no existe". */
  esCursoInexistente?: (e: unknown) => boolean;
}

const MAX_CUERPO = 16 * 1024;

export function problema(status: number, title: string, detail?: string, extra?: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ type: 'about:blank', title, status, ...(detail ? { detail } : {}), ...extra }), {
    status,
    headers: { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' },
  });
}

export const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function autorizar(req: Request, deps: DepsBase, accion: Accion, mutacion: boolean): Promise<Usuario | Response> {
  if (mutacion) {
    // Defensa CSRF: las escrituras solo se aceptan desde el propio sitio.
    const origen = req.headers.get('origin');
    const permitidos = new Set([new URL(req.url).origin, deps.origenPublico].filter(Boolean));
    if (!origen || !permitidos.has(origen)) return problema(403, 'Origen no permitido');
  }
  let u: Usuario | null;
  try { u = await deps.usuario(req); } catch { return problema(503, 'Servicio no disponible'); }
  if (!u) return problema(401, 'No autenticado', 'Inicia sesión para continuar.');
  if (!deps.limite(u.id)) {
    const r = problema(429, 'Demasiadas solicitudes', 'Espera un momento e intenta de nuevo.');
    r.headers.set('Retry-After', '60');
    return r;
  }
  if (!puede(u.rol, accion)) return problema(403, 'Sin permiso', 'Tu perfil no puede realizar esta acción.');
  if (u.debeCambiarClave) return problema(403, 'Cambio de contraseña pendiente', 'Primero cambia tu contraseña temporal.');
  return u;
}

export async function getYo(req: Request, deps: DepsBase): Promise<Response> {
  const u = await autorizar(req, deps, 'estudiantes:ver', false);
  if (u instanceof Response) return u;
  return json({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol });
}

export async function getEstudiantes(req: Request, deps: DepsEstudiantes): Promise<Response> {
  const u = await autorizar(req, deps, 'estudiantes:ver', false);
  if (u instanceof Response) return u;
  try { return json({ estudiantes: await deps.listar(u) }); }
  catch { return problema(500, 'No se pudieron cargar los estudiantes'); }
}

export async function getEstudiante(req: Request, id: string, deps: DepsEstudiantes): Promise<Response> {
  const u = await autorizar(req, deps, 'estudiantes:ver', false);
  if (u instanceof Response) return u;
  if (!IdSchema.safeParse(id).success) return problema(400, 'Identificador inválido');
  try {
    const e = await deps.obtener(u, id);
    // 404 también cuando existe pero no le corresponde: no revelamos qué estudiantes existen.
    return e ? json(e) : problema(404, 'Estudiante no encontrado');
  } catch { return problema(500, 'No se pudo cargar el estudiante'); }
}

export async function postEstudiante(req: Request, deps: DepsEstudiantes): Promise<Response> {
  const u = await autorizar(req, deps, 'estudiantes:crear', true);
  if (u instanceof Response) return u;
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) return problema(415, 'Se espera JSON');
  const texto = await req.text();
  if (texto.length > MAX_CUERPO) return problema(413, 'Solicitud demasiado grande');
  let crudo: unknown;
  try { crudo = JSON.parse(texto); } catch { return problema(400, 'JSON inválido'); }
  const r = EstudianteNuevoSchema.safeParse(crudo);
  if (!r.success) {
    return problema(400, 'Datos inválidos', 'Revisa los campos indicados.', {
      'invalid-params': r.error.issues.slice(0, 10).map((i) => ({ name: i.path.join('.'), reason: i.message })),
    });
  }
  try {
    return json(await deps.crear(u, r.data), 201);
  } catch (e) {
    if (deps.esCursoInexistente?.(e)) return problema(400, 'Datos inválidos', 'El curso no existe.');
    return problema(500, 'No se pudo crear el estudiante');
  }
}

/* ---------- límite de solicitudes en memoria (por instancia) ---------- */
export function crearLimitador(maximo: number, ventanaMs: number, ahora: () => number = Date.now) {
  const cubetas = new Map<string, { n: number; reinicio: number }>();
  return (clave: string): boolean => {
    const t = ahora();
    const c = cubetas.get(clave);
    if (!c || c.reinicio <= t) { cubetas.set(clave, { n: 1, reinicio: t + ventanaMs }); return true; }
    c.n++;
    return c.n <= maximo;
  };
}
