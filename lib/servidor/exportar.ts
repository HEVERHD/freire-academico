import { nivelDe, notaPeriodo } from '../calculos.ts';
import { aCsv, nombreArchivo, type Celda } from '../csv.ts';
import { IdSchema } from '../esquemas.ts';
import { puede, type Usuario } from '../permisos.ts';
import { boletinesCurso, periodoActual, planilla } from './academico.ts';
import { problema } from './api.ts';

/**
 * Descargas en CSV para Excel. Mismas reglas que las pantallas: sesión, permiso por acción,
 * permiso por objeto (planilla() / boletinesCurso() devuelven null si no corresponde) y RLS.
 */
export interface DepsExportar {
  usuario: (req: Request) => Promise<Usuario | null>;
}

const descarga = (csv: string, archivo: string) =>
  new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${archivo}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });

async function autorizar(req: Request, deps: DepsExportar, accion: 'exportar' | 'boletines:curso') {
  const u = await deps.usuario(req).catch(() => null);
  if (!u) return problema(401, 'No autenticado', 'Inicia sesión para continuar.');
  if (!puede(u.rol, accion) || u.debeCambiarClave) return problema(403, 'Sin permiso');
  return u;
}

/** Planilla de una materia/curso/periodo: actividades, nota del periodo y desempeño. */
export async function exportarPlanilla(req: Request, deps: DepsExportar): Promise<Response> {
  const u = await autorizar(req, deps, 'exportar');
  if (u instanceof Response) return u;
  const q = new URL(req.url).searchParams;
  const [curso, materia, periodo] = [q.get('curso'), q.get('materia'), q.get('periodo')];
  if (!IdSchema.safeParse(curso).success || !IdSchema.safeParse(materia).success || (periodo && !IdSchema.safeParse(periodo).success)) {
    return problema(400, 'Parámetros inválidos');
  }
  const d = await planilla(u, curso!, materia!, periodo ?? undefined);
  if (!d) return problema(404, 'Planilla no encontrada');
  const { escala, niveles } = d.cfg;
  const notas = new Map(d.notas.map((n) => [`${n.actividadId}|${n.estudianteId}`, n.valor]));
  const filas: Celda[][] = [
    [d.cfg.nombreColegio],
    [`${d.materia.nombre} · ${d.curso.nombre} · ${d.periodo.nombre}`],
    [],
    ['Código', 'Apellidos', 'Nombres', ...d.actividades.map((a) => `${a.nombre} (${a.peso} %)`), `Nota ${d.periodo.nombre}`, 'Desempeño'],
  ];
  for (const e of d.estudiantes) {
    const suyas = new Map(d.actividades.flatMap((a) => (notas.has(`${a.id}|${e.id}`) ? [[a.id, notas.get(`${a.id}|${e.id}`)!] as const] : [])));
    const nota = notaPeriodo(d.actividades, suyas);
    filas.push([e.codigo, e.apellidos, e.nombres, ...d.actividades.map((a) => suyas.get(a.id) ?? null), nota, nivelDe(nota, niveles, escala.decimales)?.nombre ?? '']);
  }
  return descarga(aCsv(filas, escala.decimales), nombreArchivo(['planilla', d.curso.nombre, d.materia.nombre, d.periodo.nombre]));
}

/** Consolidado de un curso: acumulado por materia, promedio y desempeño de cada estudiante (solo directivo). */
export async function exportarCurso(req: Request, deps: DepsExportar): Promise<Response> {
  const u = await autorizar(req, deps, 'boletines:curso');
  if (u instanceof Response) return u;
  const curso = new URL(req.url).searchParams.get('curso');
  if (!IdSchema.safeParse(curso).success) return problema(400, 'Parámetros inválidos');
  const d = await boletinesCurso(u, curso!);
  if (!d) return problema(404, 'Curso no encontrado');
  const { escala, niveles } = d.cfg;
  const materias = [...new Set(d.fichas.flatMap((f) => f.calificaciones.materias.map((m) => m.materia)))].sort((a, b) => a.localeCompare(b, 'es'));
  const filas: Celda[][] = [
    [d.cfg.nombreColegio],
    [`Consolidado ${d.curso.nombre} · ${d.cfg.anioLectivo} · acumulado hasta ${periodoActual(d.cfg)?.nombre ?? ''}`],
    [],
    ['Código', 'Apellidos', 'Nombres', ...materias, 'Promedio', 'Desempeño', 'Asistencia %', 'Faltas'],
  ];
  for (const f of d.fichas) {
    const porMateria = new Map(f.calificaciones.materias.map((m) => [m.materia, m.final]));
    filas.push([
      f.estudiante.codigo, f.estudiante.apellidos, f.estudiante.nombres,
      ...materias.map((m) => porMateria.get(m) ?? null),
      f.calificaciones.general,
      nivelDe(f.calificaciones.general, niveles, escala.decimales)?.nombre ?? '',
      f.asistencia.resumen.porcentaje === null ? null : Math.round(f.asistencia.resumen.porcentaje),
      f.asistencia.resumen.ausencias,
    ]);
  }
  return descarga(aCsv(filas, escala.decimales), nombreArchivo(['consolidado', d.curso.nombre, String(d.cfg.anioLectivo)]));
}
