'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { accionAsignarTarea, accionMateriasTarea } from '@/app/acciones.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

interface Props {
  estudiantes: { id: string; nombre: string }[];
  cursoId: string | null;
  /** Día de la falta (desde asistencia). */
  fechaFalta?: string;
  hoy: string;
  onCerrar: () => void;
}

const sumarDias = (f: string, n: number) => {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const campo = 'mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';

/** Diálogo para dejar una tarea a uno o varios estudiantes (p. ej. los ausentes del día). */
export function AsignarTarea({ estudiantes, cursoId, fechaFalta, hoy, onCerrar }: Props) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Asignando tarea…', 'Las familias recibirán el aviso.');
  const [materias, setMaterias] = useState<{ id: string; nombre: string }[] | null>(null);
  const [elegidos, setElegidos] = useState<Set<string>>(() => new Set(estudiantes.map((e) => e.id)));
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [hecho, setHecho] = useState<number | null>(null);

  useEffect(() => {
    let vivo = true;
    accionMateriasTarea({ cursoId }).then((r) => { if (vivo) setMaterias(r.ok ? r.datos : []); });
    return () => { vivo = false; };
  }, [cursoId]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !pendiente) onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onCerrar, pendiente]);

  const fechaTexto = fechaFalta
    ? new Date(`${fechaFalta}T12:00:00Z`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    : null;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-tarea" className="fixed inset-0 z-50 flex items-end justify-center bg-carbon-950/50 sm:items-center sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
        {hecho !== null ? (
          <div className="py-4 text-center">
            <p className="text-4xl" aria-hidden>📝</p>
            <h2 id="titulo-tarea" className="mt-2 text-lg font-bold text-carbon-950">Tarea asignada</h2>
            <p className="mt-1 text-sm text-carbon-600">
              {hecho === 1 ? 'La familia ya recibió el aviso.' : `Se asignó a ${hecho} estudiantes. Sus familias ya recibieron el aviso.`} Cuando entreguen, te llegará una notificación para revisarla.
            </p>
            <button type="button" onClick={onCerrar} className="mt-5 rounded-lg bg-marca-600 px-5 py-2 text-sm font-semibold text-white hover:bg-marca-700">Listo</button>
          </div>
        ) : (
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              const materiaId = String(f.get('materiaId') ?? '');
              setError(null);
              setCampos({});
              iniciar(async () => {
                const r = await accionAsignarTarea({
                  estudianteIds: [...elegidos],
                  ...(materiaId ? { materiaId } : {}),
                  ...(fechaFalta ? { fechaFalta } : {}),
                  titulo: String(f.get('titulo') ?? ''),
                  instrucciones: String(f.get('instrucciones') ?? ''),
                  fechaLimite: String(f.get('fechaLimite') ?? ''),
                });
                if (!r.ok) { setError(r.error); setCampos(r.campos ?? {}); return; }
                setHecho(r.datos.creadas);
                router.refresh();
              });
            }}
            className="space-y-4"
          >
            <div>
              <h2 id="titulo-tarea" className="text-lg font-bold text-carbon-950">Asignar tarea</h2>
              <p className="text-sm text-carbon-600">
                {fechaTexto ? <>Para ponerse al día por la falta del <strong className="font-semibold text-carbon-800">{fechaTexto}</strong>. </> : null}
                La familia podrá subir fotos o un PDF del trabajo hecho en casa.
              </p>
            </div>

            {estudiantes.length > 1 ? (
              <fieldset>
                <legend className="text-xs font-semibold text-carbon-700">Estudiantes ({elegidos.size} de {estudiantes.length})</legend>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {estudiantes.map((e) => {
                    const on = elegidos.has(e.id);
                    return (
                      <button
                        key={e.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setElegidos((s) => { const n = new Set(s); if (on) n.delete(e.id); else n.add(e.id); return n; })}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${on ? 'bg-marca-600 text-white ring-marca-600' : 'bg-white text-carbon-600 ring-carbon-300 hover:bg-carbon-50'}`}
                      >
                        {on ? '✓ ' : ''}{e.nombre}
                      </button>
                    );
                  })}
                </div>
                {campos.estudianteIds ? <p className="mt-1 text-xs text-marca-700">{campos.estudianteIds}</p> : null}
              </fieldset>
            ) : (
              <p className="rounded-xl bg-carbon-50 px-3 py-2 text-sm font-semibold text-carbon-900">{estudiantes[0]?.nombre}</p>
            )}

            <label className="block">
              <span className="text-xs font-semibold text-carbon-700">Materia</span>
              <select name="materiaId" className={campo} disabled={materias === null} defaultValue="">
                <option value="">{materias === null ? 'Cargando…' : 'General (sin materia)'}</option>
                {materias?.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-carbon-700">Título</span>
              <input name="titulo" required minLength={3} maxLength={120} placeholder="Ej.: Taller de fracciones, página 34" className={campo} />
              {campos.titulo ? <span className="mt-1 block text-xs text-marca-700">{campos.titulo}</span> : null}
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-carbon-700">¿Qué debe hacer?</span>
              <textarea
                name="instrucciones"
                required
                maxLength={2000}
                rows={4}
                placeholder="Explica el trabajo paso a paso. Ej.: Resolver los ejercicios 1 al 10 en el cuaderno y tomar una foto clara de cada página."
                className={campo}
              />
              {campos.instrucciones ? <span className="mt-1 block text-xs text-marca-700">{campos.instrucciones}</span> : null}
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-carbon-700">Entregar a más tardar</span>
              <input name="fechaLimite" type="date" required min={hoy} defaultValue={sumarDias(hoy, 3)} className={campo} />
              {campos.fechaLimite ? <span className="mt-1 block text-xs text-marca-700">{campos.fechaLimite}</span> : null}
            </label>

            {error ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onCerrar} className="rounded-lg border border-carbon-300 px-4 py-2 text-sm font-semibold text-carbon-800 hover:bg-carbon-50">Cancelar</button>
              <button type="submit" disabled={pendiente || elegidos.size === 0} className="rounded-lg bg-marca-600 px-5 py-2 text-sm font-bold text-white hover:bg-marca-700 disabled:opacity-60">
                {pendiente ? 'Asignando…' : elegidos.size > 1 ? `Asignar a ${elegidos.size}` : 'Asignar tarea'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
