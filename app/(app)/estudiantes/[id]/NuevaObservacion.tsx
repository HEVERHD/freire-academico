'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { accionCrearObservacion } from '@/app/acciones.ts';
import { TIPO_OBSERVACION } from '@/lib/formato.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

export function NuevaObservacion({ estudianteId }: { estudianteId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Guardando observación…');
  return (
    <form
      data-tour="fic-nueva-obs"
      className="space-y-3 rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm"
      onSubmit={(ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const f = new FormData(form);
        iniciar(async () => {
          const r = await accionCrearObservacion({
            estudianteId,
            tipo: f.get('tipo'),
            texto: f.get('texto'),
            visibleAcudiente: f.get('visible') === 'on',
          });
          if (!r.ok) { setError(r.campos ? Object.values(r.campos)[0] : r.error); return; }
          setError(null);
          form.reset();
          router.refresh();
        });
      }}
    >
      <h2 className="font-semibold text-carbon-950">Nueva observación</h2>
      <select name="tipo" defaultValue="SEGUIMIENTO" className="w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm">
        {Object.entries(TIPO_OBSERVACION).map(([k, t]) => (
          <option key={k} value={k}>{t.nombre}</option>
        ))}
      </select>
      <textarea name="texto" required maxLength={600} rows={3} placeholder="Escribe la observación…" className="w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20" />
      <label className="flex items-center gap-2 text-sm text-carbon-800">
        <input type="checkbox" name="visible" defaultChecked className="h-4 w-4 accent-marca-600" />
        Visible para el acudiente
      </label>
      {error ? <p role="alert" className="text-sm text-marca-800">⚠ {error}</p> : null}
      <button disabled={pendiente} className="w-full rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60">
        {pendiente ? 'Guardando…' : 'Guardar observación'}
      </button>
    </form>
  );
}
