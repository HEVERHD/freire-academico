/** Resumen de asistencia (puro, sirve en cliente y servidor). */

export const ESTADOS_ASISTENCIA = ['PRESENTE', 'TARDE', 'AUSENTE', 'EXCUSA'] as const;
export type EstadoAsistencia = (typeof ESTADOS_ASISTENCIA)[number];

export const INFO_ESTADO: Record<EstadoAsistencia, { nombre: string; corto: string; clase: string; activo: string }> = {
  PRESENTE: { nombre: 'Presente', corto: 'P', clase: 'text-laurel-800', activo: 'bg-laurel-600 text-white ring-laurel-700' },
  TARDE: { nombre: 'Tarde', corto: 'T', clase: 'text-dorado-800', activo: 'bg-dorado-300 text-carbon-950 ring-dorado-400' },
  AUSENTE: { nombre: 'Ausente', corto: 'A', clase: 'text-marca-700', activo: 'bg-marca-600 text-white ring-marca-700' },
  EXCUSA: { nombre: 'Excusa', corto: 'E', clase: 'text-carbon-700', activo: 'bg-carbon-800 text-white ring-carbon-900' },
};

export interface ResumenAsistencia {
  dias: number;
  presentes: number;
  tardes: number;
  ausencias: number;
  excusas: number;
  /** % de días en que asistió (presente o tarde). null si no hay registros. */
  porcentaje: number | null;
}

export function resumirAsistencia(estados: readonly EstadoAsistencia[]): ResumenAsistencia {
  const r = { dias: estados.length, presentes: 0, tardes: 0, ausencias: 0, excusas: 0 };
  for (const e of estados) {
    if (e === 'PRESENTE') r.presentes++;
    else if (e === 'TARDE') r.tardes++;
    else if (e === 'AUSENTE') r.ausencias++;
    else r.excusas++;
  }
  return { ...r, porcentaje: r.dias ? ((r.presentes + r.tardes) / r.dias) * 100 : null };
}

/** Fecha de hoy en Colombia (YYYY-MM-DD). */
export const hoyBogota = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
