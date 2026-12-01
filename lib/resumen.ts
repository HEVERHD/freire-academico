import { notaFinal, notaPeriodo, promedioPonderado, type PeriodoPeso } from './calculos.ts';

/** Arma las calificaciones de cada estudiante (por materia y periodo) a partir de datos planos. Puro. */

export interface ActividadPlano {
  id: string;
  cursoId: string;
  materiaId: string;
  periodoId: string;
  peso: number;
}
export interface NotaPlano {
  actividadId: string;
  estudianteId: string;
  valor: number;
}

export interface ResumenMateria {
  materiaId: string;
  materia: string;
  /** periodoId → nota del periodo (null si no tiene notas) */
  periodos: Record<string, number | null>;
  final: number | null;
}

export interface Calificaciones {
  materias: ResumenMateria[];
  /** periodoId → promedio de las materias en ese periodo */
  porPeriodo: Record<string, number | null>;
  /** Promedio de las notas finales (acumuladas) de todas las materias */
  general: number | null;
}

const promedioSimple = (xs: (number | null)[]) => promedioPonderado(xs.map((valor) => ({ valor, peso: 1 })));

export function resumir(args: {
  estudiantes: readonly { id: string; cursoId: string | null }[];
  actividades: readonly ActividadPlano[];
  notas: readonly NotaPlano[];
  periodos: readonly PeriodoPeso[];
  materias: readonly { id: string; nombre: string }[];
}): Map<string, Calificaciones> {
  const nombreMateria = new Map(args.materias.map((m) => [m.id, m.nombre]));
  const notasPorEstudiante = new Map<string, Map<string, number>>();
  for (const n of args.notas) {
    let m = notasPorEstudiante.get(n.estudianteId);
    if (!m) notasPorEstudiante.set(n.estudianteId, (m = new Map()));
    m.set(n.actividadId, n.valor);
  }
  // curso → materia → periodo → actividades
  const indice = new Map<string, Map<string, Map<string, ActividadPlano[]>>>();
  for (const a of args.actividades) {
    const porMateria = indice.get(a.cursoId) ?? indice.set(a.cursoId, new Map()).get(a.cursoId)!;
    const porPeriodo = porMateria.get(a.materiaId) ?? porMateria.set(a.materiaId, new Map()).get(a.materiaId)!;
    (porPeriodo.get(a.periodoId) ?? porPeriodo.set(a.periodoId, []).get(a.periodoId)!).push(a);
  }

  const salida = new Map<string, Calificaciones>();
  for (const e of args.estudiantes) {
    const susNotas = notasPorEstudiante.get(e.id) ?? new Map<string, number>();
    const porMateria = (e.cursoId && indice.get(e.cursoId)) || new Map<string, Map<string, ActividadPlano[]>>();
    const materias: ResumenMateria[] = [...porMateria.entries()]
      .map(([materiaId, porPeriodo]) => {
        const periodos: Record<string, number | null> = {};
        for (const p of args.periodos) periodos[p.id] = notaPeriodo(porPeriodo.get(p.id) ?? [], susNotas);
        return {
          materiaId,
          materia: nombreMateria.get(materiaId) ?? 'Materia',
          periodos,
          final: notaFinal(args.periodos.map((p) => ({ peso: p.peso, nota: periodos[p.id] }))),
        };
      })
      .sort((a, b) => a.materia.localeCompare(b.materia, 'es'));
    const porPeriodo: Record<string, number | null> = {};
    for (const p of args.periodos) porPeriodo[p.id] = promedioSimple(materias.map((m) => m.periodos[p.id]));
    salida.set(e.id, { materias, porPeriodo, general: promedioSimple(materias.map((m) => m.final)) });
  }
  return salida;
}
