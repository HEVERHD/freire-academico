'use client';

/**
 * Modal de carga global. Cualquier componente avisa que está trabajando con
 * `useCarga(pendiente, 'Guardando notas…')` y un solo modal (montado en el layout raíz) lo muestra.
 *
 * - Aparece solo si la espera pasa de RETRASO ms (lo rápido no parpadea) y, una vez visible,
 *   se queda al menos MINIMO ms (no destella).
 * - Si la espera se alarga, cambia el texto secundario para tranquilizar.
 * - Accesible: role="status" + aria-live, bloquea clics mientras guarda, respeta "reducir movimiento".
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

interface Tarea { mensaje: string; detalle?: string }

const RETRASO = 250;
const MINIMO = 450;

/* ---------- Almacén mínimo (sin librerías) ---------- */
let siguiente = 0;
const tareas = new Map<number, Tarea>();
const oyentes = new Set<() => void>();
let instantanea: Tarea | null = null;
const avisar = () => {
  instantanea = tareas.size ? [...tareas.values()].at(-1)! : null; // la más reciente manda el mensaje
  oyentes.forEach((o) => o());
};
const suscribir = (o: () => void) => { oyentes.add(o); return () => oyentes.delete(o); };

/** Muestra el modal mientras `activo` sea true. */
export function useCarga(activo: boolean, mensaje = 'Guardando…', detalle?: string) {
  useEffect(() => {
    if (!activo) return;
    const id = ++siguiente;
    tareas.set(id, { mensaje, detalle });
    avisar();
    return () => { tareas.delete(id); avisar(); };
  }, [activo, mensaje, detalle]);
}

/* ---------- Modal ---------- */
export function ModalCarga() {
  const tarea = useSyncExternalStore(suscribir, () => instantanea, () => null);
  const [visible, setVisible] = useState<Tarea | null>(null);
  const [lento, setLento] = useState(false);
  const desde = useRef(0);

  useEffect(() => {
    if (tarea) {
      if (visible) { setVisible(tarea); return; }
      const t = setTimeout(() => { desde.current = Date.now(); setLento(false); setVisible(tarea); }, RETRASO);
      return () => clearTimeout(t);
    }
    if (!visible) return;
    const t = setTimeout(() => setVisible(null), Math.max(0, MINIMO - (Date.now() - desde.current)));
    return () => clearTimeout(t);
  }, [tarea, visible]);

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setLento(true), 6000);
    return () => clearTimeout(t);
  }, [visible]);

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-carbon-950/30 p-6 backdrop-blur-[2px] motion-safe:animate-[carga-fondo_200ms_ease-out]" aria-busy="true">
      <div role="status" aria-live="polite"
        className="w-full max-w-xs rounded-3xl bg-white px-8 py-7 text-center shadow-2xl ring-1 ring-carbon-200 motion-safe:animate-[carga-tarjeta_260ms_cubic-bezier(0.2,0.8,0.2,1)]">
        <Indicador />
        <p className="mt-5 text-base font-bold text-carbon-950">{visible.mensaje}</p>
        <p className="mt-1 text-sm text-carbon-600">
          {lento ? 'Está tardando un poco más de lo normal. No cierres esta ventana.' : visible.detalle ?? 'Un momento, por favor.'}
        </p>
        <div className="mx-auto mt-5 h-1 w-full overflow-hidden rounded-full bg-carbon-100">
          <div className="h-full w-1/3 rounded-full bg-marca-600 motion-safe:animate-[carga-barra_1.3s_ease-in-out_infinite] motion-reduce:w-full motion-reduce:opacity-40" />
        </div>
      </div>
    </div>
  );
}

/** Escudo del colegio dentro de un aro que gira (en "reducir movimiento" queda quieto). */
export function Indicador({ tamano = 72 }: { tamano?: number }) {
  return (
    <div className="relative mx-auto" style={{ width: tamano, height: tamano }} aria-hidden>
      <svg viewBox="0 0 72 72" className="absolute inset-0 h-full w-full motion-safe:animate-spin [animation-duration:1.1s]">
        <circle cx="36" cy="36" r="33" fill="none" stroke="var(--color-carbon-100)" strokeWidth="4" />
        <circle cx="36" cy="36" r="33" fill="none" stroke="var(--color-marca-600)" strokeWidth="4" strokeLinecap="round" strokeDasharray="52 156" />
        <circle cx="36" cy="36" r="33" fill="none" stroke="var(--color-dorado-300)" strokeWidth="4" strokeLinecap="round" strokeDasharray="14 194" strokeDashoffset="-60" />
      </svg>
      <img src="/marca/logo-freire-512.png" alt="" className="absolute inset-[14%] h-[72%] w-[72%] object-contain" />
    </div>
  );
}
