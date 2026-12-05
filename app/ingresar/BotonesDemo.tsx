'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { Rol } from '@/lib/permisos.ts';
import { accionEntrarDemo } from './acciones-demo.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

const ESTILO: Record<Rol, string> = {
  DIRECTIVO: 'bg-marca-600 text-white',
  DOCENTE: 'bg-carbon-900 text-white',
  ACUDIENTE: 'bg-dorado-300 text-carbon-950',
  ESTUDIANTE: 'bg-laurel-600 text-white',
};
const ETIQUETA: Record<Rol, string> = { DIRECTIVO: 'Directivo', DOCENTE: 'Docente', ACUDIENTE: 'Acudiente', ESTUDIANTE: 'Estudiante' };

export function BotonesDemo({ cuentas }: { cuentas: { rol: Rol; quien: string; descripcion: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState<Rol | null>(null);
  const [entrando, iniciar] = useTransition();
  useCarga(entrando, 'Entrando…', 'Preparando tu panel.');
  return (
    <section aria-labelledby="titulo-demo" className="mb-6 rounded-2xl border-2 border-dashed border-dorado-300 bg-dorado-50 p-4 dark:border-dorado-700 dark:bg-dorado-950/40">
      <h2 id="titulo-demo" className="text-sm font-bold text-carbon-950 dark:text-dorado-100">Modo presentación</h2>
      <p className="mb-3 text-xs text-carbon-700 dark:text-dorado-200/80">Entra con un clic como cada perfil. Datos 100 % ficticios.</p>
      <div className="grid grid-cols-2 gap-2">
        {cuentas.map((c) => (
          <button
            key={c.rol}
            type="button"
            disabled={cargando !== null}
            title={c.descripcion}
            onClick={() => {
              setCargando(c.rol);
              setError(null);
              iniciar(async () => {
                const e = await accionEntrarDemo({ rol: c.rol });
                if (e) { setError(e); setCargando(null); return; }
                router.replace('/panel');
                router.refresh();
              });
            }}
            className={`rounded-xl px-3 py-2.5 text-left transition hover:opacity-90 disabled:opacity-60 ${ESTILO[c.rol]}`}
          >
            <span className="block text-sm font-bold">{cargando === c.rol ? 'Entrando…' : ETIQUETA[c.rol]}</span>
            <span className="block truncate text-[11px] opacity-90">{c.quien}</span>
          </button>
        ))}
      </div>
      {error ? <p role="alert" className="mt-2 text-xs text-marca-800">⚠ {error}</p> : null}
    </section>
  );
}
