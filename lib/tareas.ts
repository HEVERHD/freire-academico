/** Textos y colores de las tareas (compartidos por servidor y navegador). */
export type EstadoTarea = 'ASIGNADA' | 'ENTREGADA' | 'APROBADA' | 'DEVUELTA';

/** El mismo estado se nombra distinto según quién mira: al docente le importa "por revisar"; a la familia, "en revisión". */
export function infoEstadoTarea(estado: EstadoTarea, staff: boolean): { nombre: string; clase: string; icono: string } {
  switch (estado) {
    case 'ASIGNADA':
      return staff
        ? { nombre: 'Esperando entrega', clase: 'bg-carbon-100 text-carbon-700', icono: '⏳' }
        : { nombre: 'Por entregar', clase: 'bg-dorado-100 text-dorado-900', icono: '📝' };
    case 'DEVUELTA':
      return staff
        ? { nombre: 'Devuelta para corregir', clase: 'bg-dorado-100 text-dorado-900', icono: '↩' }
        : { nombre: 'Por corregir', clase: 'bg-marca-100 text-marca-800', icono: '↩' };
    case 'ENTREGADA':
      return staff
        ? { nombre: 'Por revisar', clase: 'bg-marca-100 text-marca-800', icono: '📥' }
        : { nombre: 'En revisión', clase: 'bg-carbon-100 text-carbon-700', icono: '📤' };
    case 'APROBADA':
      return { nombre: 'Aprobada', clase: 'bg-laurel-100 text-laurel-800', icono: '✓' };
  }
}

export const fechaTarea = (f: string, conDia = true) =>
  new Date(`${f}T12:00:00Z`).toLocaleDateString('es-CO', { ...(conDia ? { weekday: 'short' as const } : {}), day: 'numeric', month: 'short', timeZone: 'UTC' });

export const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });

export const pesoArchivo = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
