'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { accionMarcarNotificaciones } from '@/app/acciones.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

export function MarcarTodas() {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Actualizando…');
  return (
    <button
      type="button"
      disabled={pendiente}
      onClick={() => iniciar(async () => { await accionMarcarNotificaciones({}); router.refresh(); })}
      className="rounded-lg border border-carbon-300 bg-white px-4 py-2 text-sm font-semibold text-carbon-800 hover:bg-carbon-100 disabled:opacity-60"
    >
      Marcar todas como leídas
    </button>
  );
}

/** Al abrir una notificación se marca como leída (sin bloquear la navegación). */
export function AbrirNotificacion({ id, leida, children }: { id: string; leida: boolean; children: React.ReactNode }) {
  return (
    <div onClickCapture={() => { if (!leida) void accionMarcarNotificaciones({ id }); }}>
      {children}
    </div>
  );
}
