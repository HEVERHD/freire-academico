'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { accionEditarTarea, accionEliminarTarea, accionRevisarTarea } from '@/app/acciones.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';
import type { EstadoTarea } from '@/lib/tareas.ts';

const campo = 'mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';

/** Aprobar o devolver una tarea entregada. */
export function Revision({ tareaId }: { tareaId: string }) {
  const router = useRouter();
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Guardando revisión…', 'La familia recibirá el aviso.');

  const decidir = (decision: 'APROBAR' | 'DEVOLVER') =>
    iniciar(async () => {
      setError(null);
      const r = await accionRevisarTarea({ id: tareaId, decision, comentario });
      if (!r.ok) { setError(r.campos ? Object.values(r.campos)[0] : r.error); return; }
      router.refresh();
    });

  return (
    <div data-tour="tar-revision" className="mt-5 border-t border-carbon-100 pt-4">
      <h3 className="text-sm font-bold text-carbon-800">Revisión</h3>
      <label className="mt-2 block">
        <span className="text-xs font-semibold text-carbon-700">Comentario para la familia</span>
        <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={600} rows={2} placeholder="Opcional al aprobar. Obligatorio si la devuelves: explica qué corregir." className={campo} />
      </label>
      {error ? <p role="alert" className="mt-2 rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" disabled={pendiente} onClick={() => decidir('DEVOLVER')} className="rounded-xl border border-dorado-300 bg-dorado-50 px-4 py-2.5 text-sm font-bold text-dorado-900 hover:bg-dorado-100 disabled:opacity-60">↩ Devolver para corregir</button>
        <button type="button" disabled={pendiente} onClick={() => decidir('APROBAR')} className="rounded-xl bg-laurel-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-laurel-800 disabled:opacity-60">✓ Aprobar</button>
      </div>
    </div>
  );
}

interface TareaEditable { id: string; titulo: string; instrucciones: string; fechaLimite: string; estado: EstadoTarea; esAutor: boolean; tieneArchivos: boolean }

/** Editar, aprobar lo entregado en físico, o eliminar. */
export function AccionesDocente({ tarea, hoy, rol }: { tarea: TareaEditable; hoy: string; rol: string }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Guardando…');
  if (tarea.estado === 'APROBADA') return null;
  const puedeBorrar = rol === 'DIRECTIVO' || (tarea.esAutor && tarea.estado === 'ASIGNADA' && !tarea.tieneArchivos);
  const abierta = tarea.estado === 'ASIGNADA' || tarea.estado === 'DEVUELTA';

  if (editando) {
    return (
      <form
        className="mt-5 space-y-3 border-t border-carbon-100 pt-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget);
          iniciar(async () => {
            const r = await accionEditarTarea({ id: tarea.id, titulo: String(f.get('titulo')), instrucciones: String(f.get('instrucciones')), fechaLimite: String(f.get('fechaLimite')) });
            if (!r.ok) { setError(r.campos ? Object.values(r.campos)[0] : r.error); return; }
            setEditando(false);
            router.refresh();
          });
        }}
      >
        <label className="block"><span className="text-xs font-semibold text-carbon-700">Título</span><input name="titulo" defaultValue={tarea.titulo} required minLength={3} maxLength={120} className={campo} /></label>
        <label className="block"><span className="text-xs font-semibold text-carbon-700">Qué hay que hacer</span><textarea name="instrucciones" defaultValue={tarea.instrucciones} required maxLength={2000} rows={4} className={campo} /></label>
        <label className="block"><span className="text-xs font-semibold text-carbon-700">Entregar a más tardar</span><input name="fechaLimite" type="date" defaultValue={tarea.fechaLimite} required className={campo} /></label>
        {error ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setEditando(false)} className="rounded-lg border border-carbon-300 px-4 py-2 text-sm font-semibold text-carbon-800">Cancelar</button>
          <button type="submit" disabled={pendiente} className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-bold text-white hover:bg-marca-700 disabled:opacity-60">Guardar</button>
        </div>
      </form>
    );
  }

  return (
    <div className="mt-5 flex flex-wrap gap-2 border-t border-carbon-100 pt-4 text-sm">
      <button type="button" onClick={() => setEditando(true)} className="rounded-lg border border-carbon-300 px-3 py-1.5 font-semibold text-carbon-800 hover:bg-carbon-50">✎ Editar</button>
      {abierta ? (
        <button
          type="button"
          disabled={pendiente}
          onClick={() => {
            if (!confirm('¿Marcar como aprobada? Úsalo si el estudiante entregó el trabajo en físico.')) return;
            iniciar(async () => {
              const r = await accionRevisarTarea({ id: tarea.id, decision: 'APROBAR', comentario: 'Entregada en físico.' });
              if (!r.ok) setError(r.error);
              router.refresh();
            });
          }}
          className="rounded-lg border border-laurel-300 px-3 py-1.5 font-semibold text-laurel-800 hover:bg-laurel-50"
        >
          ✓ Entregó en físico
        </button>
      ) : null}
      {puedeBorrar ? (
        <button
          type="button"
          disabled={pendiente}
          onClick={() => {
            if (!confirm(tarea.tieneArchivos ? '¿Eliminar la tarea y los archivos que subió la familia? No se puede deshacer.' : '¿Eliminar esta tarea?')) return;
            iniciar(async () => {
              const r = await accionEliminarTarea({ id: tarea.id });
              if (!r.ok) { setError(r.error); return; }
              router.push('/tareas');
            });
          }}
          className="rounded-lg px-3 py-1.5 font-semibold text-marca-700 hover:bg-marca-50"
        >
          Eliminar
        </button>
      ) : null}
      {error ? <p role="alert" className="w-full text-marca-800">⚠ {error}</p> : null}
      {hoy > tarea.fechaLimite && abierta ? <p className="w-full text-xs text-carbon-600">La fecha de entrega ya pasó: puedes ampliarla con “Editar”.</p> : null}
    </div>
  );
}
