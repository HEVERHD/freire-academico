'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { authCliente } from '@/lib/authCliente.ts';

/**
 * Botón "Salir" con confirmación amable. Usa <dialog> nativo: atrapa el foco, se cierra con Esc
 * o tocando fuera, y en celular sube desde abajo.
 */
export function BotonSalir({ nombre }: { nombre?: string }) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [saliendo, setSaliendo] = useState(false);
  const primerNombre = (nombre ?? '').replace(/^Prof\.\s*/, '').split(' ')[0];

  async function salir() {
    setSaliendo(true);
    try {
      await authCliente.signOut();
    } finally {
      router.replace('/ingresar');
      router.refresh();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className="rounded-lg border border-carbon-300 px-3 py-1.5 text-sm text-carbon-800 hover:bg-carbon-100"
      >
        Salir
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby="titulo-salir"
        onClick={(e) => { if (e.target === dialogo.current && !saliendo) dialogo.current.close(); }}
        className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-white p-0 text-carbon-900 shadow-2xl backdrop:bg-carbon-950/50 backdrop:backdrop-blur-sm open:animate-aparecer sm:m-auto sm:max-w-sm sm:rounded-3xl"
      >
        <div className="p-6 text-center sm:p-7" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-marca-50 text-3xl ring-8 ring-marca-50/60" aria-hidden>
            👋
          </div>
          <h2 id="titulo-salir" className="mt-4 text-xl font-extrabold tracking-tight text-carbon-950">
            {primerNombre ? `¿Ya te vas, ${primerNombre}?` : '¿Ya te vas?'}
          </h2>
          <p className="mt-2 text-sm text-carbon-600">
            Vas a cerrar tu sesión en este dispositivo. Tus datos quedan guardados y puedes volver a entrar cuando quieras.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              autoFocus
              disabled={saliendo}
              onClick={() => dialogo.current?.close()}
              className="flex-1 rounded-xl border border-carbon-300 px-4 py-3 text-sm font-semibold text-carbon-800 hover:bg-carbon-100 disabled:opacity-60"
            >
              Seguir aquí
            </button>
            <button
              type="button"
              disabled={saliendo}
              onClick={salir}
              className="flex-1 rounded-xl bg-marca-600 px-4 py-3 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-70"
            >
              {saliendo ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </button>
          </div>
          <p className="mt-4 text-xs text-carbon-500">Si usas un computador compartido, cierra siempre la sesión.</p>
        </div>
      </dialog>
    </>
  );
}
