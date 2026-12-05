import { Indicador } from '../_ui/Carga.tsx';

/** Mientras carga una pantalla (navegación): el contenido anterior se reemplaza por esto, con el menú visible. */
export default function Cargando() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-[50vh] place-items-center">
      <div className="text-center">
        <Indicador tamano={64} />
        <p className="mt-4 text-sm font-semibold text-carbon-700">Cargando…</p>
      </div>
    </div>
  );
}
