'use client';

import { useRouter } from 'next/navigation';
import { authCliente } from '@/lib/authCliente.ts';

export function BotonSalir() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authCliente.signOut();
        router.replace('/ingresar');
        router.refresh();
      }}
      className="rounded-lg border border-carbon-300 px-3 py-1.5 text-sm text-carbon-800 hover:bg-carbon-100"
    >
      Salir
    </button>
  );
}
