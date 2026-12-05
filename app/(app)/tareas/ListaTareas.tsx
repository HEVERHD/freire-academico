import Link from 'next/link';
import { fechaTarea, infoEstadoTarea } from '@/lib/tareas.ts';
import type { TareaVista } from '@/lib/servidor/tareas.ts';

/** Fila de una tarea (componente de servidor). */
export function FilaTarea({ t, staff, conEstudiante = true }: { t: TareaVista; staff: boolean; conEstudiante?: boolean }) {
  const e = infoEstadoTarea(t.estado, staff);
  const archivos = t.archivos.filter((a) => a.intento === t.intento).length;
  return (
    <li>
      <Link href={`/tareas/${t.id}`} className="flex items-start gap-3 px-4 py-3 transition hover:bg-carbon-50 focus-visible:bg-carbon-50">
        <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base ${e.clase}`} aria-hidden>{e.icono}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-carbon-950">{t.titulo}</span>
          <span className="block text-xs text-carbon-600">
            {conEstudiante ? <>{t.estudiante.nombre}{t.estudiante.curso ? ` · ${t.estudiante.curso}` : ''} · </> : null}
            {t.materia ?? 'General'}
            {t.fechaFalta ? ` · por la falta del ${fechaTarea(t.fechaFalta, false)}` : ''}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span className={`rounded-full px-2 py-0.5 ${e.clase}`}>{e.nombre}</span>
            {t.estado !== 'APROBADA' ? (
              <span className={`rounded-full px-2 py-0.5 ${t.vencida ? 'bg-marca-600 text-white' : 'bg-white text-carbon-700 ring-1 ring-carbon-200'}`}>
                {t.vencida ? 'Venció' : 'Entrega'} {fechaTarea(t.fechaLimite)}
              </span>
            ) : null}
            {archivos ? <span className="rounded-full bg-white px-2 py-0.5 text-carbon-700 ring-1 ring-carbon-200">📎 {archivos}</span> : null}
          </span>
        </span>
        <span className="self-center text-carbon-400" aria-hidden>›</span>
      </Link>
    </li>
  );
}

export function GrupoTareas({ titulo, tareas, staff, vacio, conEstudiante, tour }: { titulo: string; tareas: TareaVista[]; staff: boolean; vacio?: string; conEstudiante?: boolean; tour?: string }) {
  if (!tareas.length && !vacio) return null;
  return (
    <section data-tour={tour} className="mb-6">
      <h2 className="mb-2 text-sm font-bold tracking-wide text-carbon-700 uppercase">
        {titulo} <span className="ml-1 rounded-full bg-carbon-100 px-2 py-0.5 text-xs text-carbon-700">{tareas.length}</span>
      </h2>
      {tareas.length ? (
        <ul className="divide-y divide-carbon-100 overflow-hidden rounded-2xl border border-carbon-200 bg-white shadow-sm">
          {tareas.map((t) => <FilaTarea key={t.id} t={t} staff={staff} conEstudiante={conEstudiante} />)}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-carbon-300 px-4 py-5 text-center text-sm text-carbon-600">{vacio}</p>
      )}
    </section>
  );
}
