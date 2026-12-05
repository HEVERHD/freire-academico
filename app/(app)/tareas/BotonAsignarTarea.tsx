'use client';

import { useState } from 'react';
import { AsignarTarea } from './AsignarTarea.tsx';

export function BotonAsignarTarea({ estudiante, cursoId, hoy }: { estudiante: { id: string; nombre: string }; cursoId: string | null; hoy: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="inline-flex items-center gap-2 rounded-lg border border-carbon-300 bg-white px-4 py-2 text-sm font-semibold text-carbon-800 transition hover:bg-carbon-100">
        📝 Asignar tarea
      </button>
      {abierto ? <AsignarTarea estudiantes={[estudiante]} cursoId={cursoId} hoy={hoy} onCerrar={() => setAbierto(false)} /> : null}
    </>
  );
}
