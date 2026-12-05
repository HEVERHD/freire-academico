'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { accionCambiarClave } from '@/app/acciones.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

const campo = 'mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';

export function FormularioClave({ obligatorio }: { obligatorio: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Actualizando tu contraseña…');
  return (
    <form
      className="space-y-4 rounded-2xl border border-carbon-200 bg-white p-6 shadow-sm"
      onSubmit={(ev) => {
        ev.preventDefault();
        const f = Object.fromEntries(new FormData(ev.currentTarget));
        iniciar(async () => {
          const r = await accionCambiarClave(f);
          if (!r.ok) { setError(r.campos ? Object.values(r.campos)[0] : r.error); return; }
          router.replace('/panel');
          router.refresh();
        });
      }}
    >
      <label className="block"><span className="text-sm font-medium">{obligatorio ? 'Contraseña temporal' : 'Contraseña actual'}</span><input name="actual" type="password" autoComplete="current-password" required className={campo} /></label>
      <label className="block"><span className="text-sm font-medium">Nueva contraseña</span><input name="nueva" type="password" autoComplete="new-password" required minLength={10} className={campo} /></label>
      <label className="block"><span className="text-sm font-medium">Repite la nueva contraseña</span><input name="confirmacion" type="password" autoComplete="new-password" required minLength={10} className={campo} /></label>
      {error ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}
      <button disabled={pendiente} className="w-full rounded-lg bg-marca-600 px-4 py-2.5 font-semibold text-white hover:bg-marca-700 disabled:opacity-60">
        {pendiente ? 'Guardando…' : 'Guardar contraseña'}
      </button>
      {!obligatorio ? <Link href="/panel" className="block text-center text-sm text-carbon-600 hover:text-marca-700">Cancelar</Link> : null}
    </form>
  );
}
