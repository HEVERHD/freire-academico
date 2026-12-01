'use client';

import Link from 'next/link';

export function BarraImpresion({ volver, titulo }: { volver: string; titulo: string }) {
  return (
    <div className="sticky top-0 z-10 border-b border-carbon-200 bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-[210mm] items-center justify-between gap-3 px-4 py-3">
        <Link href={volver} className="text-sm font-medium text-carbon-600 hover:text-marca-700">← Volver</Link>
        <p className="hidden text-sm font-semibold text-carbon-800 sm:block">{titulo}</p>
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700">
          Imprimir / Guardar PDF
        </button>
      </div>
    </div>
  );
}
