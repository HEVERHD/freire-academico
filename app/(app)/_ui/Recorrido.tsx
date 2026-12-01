'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Rol } from '@/lib/permisos.ts';
import { AL_FINAL_GENERAL, AL_FINAL_SECCION, descripcionDe, GENERAL, seccionDe, type Paso } from '@/lib/recorridos.ts';

type Rect = { top: number; left: number; width: number; height: number };

/**
 * Recorrido guiado (inducción). En el inicio sale el general del rol; en cada sección, uno que
 * explica esa pantalla. Cada uno aparece solo la primera vez y se repite con el botón "?".
 * Que ya se vio se guarda solo en este navegador (es una comodidad, no un dato).
 * El contenido está en lib/recorridos.ts.
 */

type Activo = { clave: string; general: boolean; icono: string; nombre: string; descripcion: string; pasos: Paso[] };

const CLAVE = (usuarioId: string, seccion?: string) => `freire-recorrido-v1-${usuarioId}${seccion ? `-${seccion}` : ''}`;
export const EVENTO_RECORRIDO = 'freire:recorrido';

const existe = (p: Paso) => !p.objetivo || !!document.querySelector(`[data-tour="${p.objetivo}"]`);

function recorridoPara(ruta: string, rol: Rol): Activo | null {
  const s = seccionDe(ruta, rol);
  if (s) {
    const pasos = s.pasos[rol]!.filter(existe);
    // Si la pantalla está vacía y no hay nada que señalar, no tiene sentido el recorrido de la sección.
    if (pasos.length) return { clave: s.clave, general: false, icono: s.icono, nombre: s.nombre, descripcion: descripcionDe(s, rol), pasos: [...pasos, AL_FINAL_SECCION].filter(existe) };
    return null;
  }
  if (ruta !== '/panel') return null;
  return { clave: '', general: true, icono: '', nombre: '', descripcion: '', pasos: [...GENERAL[rol], AL_FINAL_GENERAL].filter(existe) };
}

export function Recorrido({ rol, nombre, usuarioId }: { rol: Rol; nombre: string; usuarioId: string }) {
  const ruta = usePathname();
  const [paso, setPaso] = useState<number | null>(null); // null = cerrado; -1 = bienvenida
  const [rec, setRec] = useState<Activo | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const tarjeta = useRef<HTMLDivElement>(null);
  const primerNombre = nombre.replace(/^Prof\.\s*/, '').split(' ')[0];
  const pasos = rec?.pasos ?? [];
  const abierto = useRef(false);
  useEffect(() => { abierto.current = paso !== null; }, [paso]);

  const iniciar = useCallback((manual: boolean) => {
    // Desde una pantalla sin recorrido propio, el "?" muestra el general (con sus pasos que existan aquí).
    const r = recorridoPara(ruta, rol) ?? (manual ? { clave: '', general: true, icono: '', nombre: '', descripcion: '', pasos: [...GENERAL[rol], AL_FINAL_GENERAL].filter(existe) } : null);
    if (!r) return;
    if (!manual && abierto.current) return; // ya lo abrió con "?"
    setRec(r);
    // Si lo pidió con "?" en una sección, va directo al primer paso.
    setPaso(manual && !r.general ? 0 : -1);
  }, [ruta, rol]);

  const terminar = useCallback(() => {
    setPaso(null);
    setRect(null);
    if (rec) {
      try { localStorage.setItem(CLAVE(usuarioId, rec.clave || undefined), new Date().toISOString()); } catch { /* sin almacenamiento */ }
    }
  }, [usuarioId, rec]);

  // Primera vez en el inicio (general) o en cada sección: aparece solo, un momento después de cargar.
  useEffect(() => {
    setPaso(null);
    setRect(null);
    const s = seccionDe(ruta, rol);
    if (!s && ruta !== '/panel') return;
    let visto = false;
    try { visto = !!localStorage.getItem(CLAVE(usuarioId, s?.clave)); } catch { visto = true; }
    if (visto) return;
    const t = setTimeout(() => iniciar(false), 700);
    return () => clearTimeout(t);
  }, [usuarioId, ruta, rol, iniciar]);

  // Botón "?" del encabezado
  useEffect(() => {
    const abrir = () => iniciar(true);
    window.addEventListener(EVENTO_RECORRIDO, abrir);
    return () => window.removeEventListener(EVENTO_RECORRIDO, abrir);
  }, [iniciar]);

  const actual = paso !== null && paso >= 0 ? pasos[paso] : null;

  // Ubicar el foco sobre el elemento del paso actual
  useLayoutEffect(() => {
    if (!actual?.objetivo) { setRect(null); return; }
    const el = document.querySelector<HTMLElement>(`[data-tour="${actual.objetivo}"]`);
    if (!el) { setRect(null); return; }
    // Si el elemento es más alto que media pantalla, se muestra su comienzo (bajo el encabezado fijo).
    const r0 = el.getBoundingClientRect();
    if (r0.height > window.innerHeight * 0.5) window.scrollTo({ top: window.scrollY + r0.top - 150, behavior: 'smooth' });
    else el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    const medir = () => {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    medir();
    const t = setTimeout(medir, 350); // después del desplazamiento suave
    window.addEventListener('resize', medir);
    window.addEventListener('scroll', medir, true);
    return () => { clearTimeout(t); window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir, true); };
  }, [actual]);

  // Teclado: Esc omite, flechas navegan
  useEffect(() => {
    if (paso === null) return;
    tarjeta.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') terminar();
      if (e.key === 'ArrowRight' && paso >= 0) setPaso((p) => (p !== null && p < pasos.length - 1 ? p + 1 : p));
      if (e.key === 'ArrowLeft' && paso > 0) setPaso((p) => (p !== null ? p - 1 : p));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [paso, pasos.length, terminar]);

  if (paso === null) return null;

  /* ---------- Bienvenida de una sección ---------- */
  if (paso === -1 && rec && !rec.general) {
    return (
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-carbon-950/50 backdrop-blur-[2px] sm:items-center sm:p-4">
        <div
          ref={tarjeta}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-recorrido"
          className="w-full max-w-sm animate-aparecer rounded-t-3xl bg-white p-6 text-center shadow-2xl outline-none sm:rounded-3xl"
          style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        >
          <span aria-hidden className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-marca-50 text-3xl ring-8 ring-marca-50/60">{rec.icono}</span>
          <p className="mt-4 text-xs font-bold tracking-wider text-marca-700 uppercase">Cómo funciona</p>
          <h2 id="titulo-recorrido" className="mt-1 text-xl font-extrabold tracking-tight text-carbon-950">{rec.nombre}</h2>
          <p className="mt-2 text-sm text-carbon-600">{rec.descripcion}</p>
          <p className="mt-3 text-sm text-carbon-700">¿Te mostramos cómo se usa? Son {pasos.length} pasos cortos.</p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={terminar} className="flex-1 rounded-xl border border-carbon-300 px-4 py-3 text-sm font-semibold text-carbon-800 hover:bg-carbon-100">
              Ahora no
            </button>
            <button type="button" onClick={() => setPaso(0)} className="flex-1 rounded-xl bg-marca-600 px-4 py-3 text-sm font-semibold text-white hover:bg-marca-700">
              Mostrarme →
            </button>
          </div>
          <p className="mt-4 text-xs text-carbon-500">Puedes verlo cuando quieras con el botón «?».</p>
        </div>
      </div>
    );
  }

  /* ---------- Bienvenida general ---------- */
  if (paso === -1) {
    return (
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-carbon-950/60 backdrop-blur-sm sm:items-center sm:p-4">
        <div
          ref={tarjeta}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-recorrido"
          className="w-full max-w-md animate-aparecer overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl"
        >
          <div className="relative bg-gradient-to-br from-marca-600 to-marca-800 px-6 pt-8 pb-10 text-center text-white">
            <div aria-hidden className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />
            <span className="relative mx-auto grid h-20 w-20 place-items-center rounded-2xl bg-white shadow-lg">
              <img src="/marca/logo-freire-512.png" alt="" width={64} height={64} className="h-16 w-16" />
            </span>
            <h2 id="titulo-recorrido" className="relative mt-4 text-2xl font-extrabold tracking-tight">{primerNombre ? `¡Hola, ${primerNombre}!` : '¡Hola!'}</h2>
            <p className="relative mt-1 text-white/85">Te damos la bienvenida a la plataforma académica del Centro de Enseñanza Freire.</p>
          </div>
          <div className="p-6" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
            <p className="text-center text-carbon-700">Te mostramos en <b>1 minuto</b> todo lo que puedes hacer. Son {pasos.length} pasos cortos.</p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
              <button type="button" onClick={terminar} className="flex-1 rounded-xl border border-carbon-300 px-4 py-3 text-sm font-semibold text-carbon-800 hover:bg-carbon-100">
                Omitir por ahora
              </button>
              <button type="button" onClick={() => setPaso(0)} className="flex-1 rounded-xl bg-marca-600 px-4 py-3 text-sm font-semibold text-white hover:bg-marca-700">
                Empezar recorrido →
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Pasos con foco ---------- */
  const margen = 8;
  const ancho = 320;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const abajo = rect ? rect.top + rect.height / 2 < vh / 2 : true;
  // Elemento muy alto: la tarjeta del paso queda fija abajo para no salirse de la pantalla.
  const grande = rect ? rect.height > vh * 0.5 : false;
  const izquierda = rect ? Math.min(Math.max(12, rect.left + rect.width / 2 - ancho / 2), vw - ancho - 12) : 0;
  const esUltimo = paso === pasos.length - 1;

  return (
    <div className="fixed inset-0 z-[60]" aria-live="polite">
      {/* Clic fuera: no hace nada (evita cerrar por accidente) */}
      <div className="absolute inset-0" />
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-xl outline-4 outline-dorado-300 transition-all duration-300"
          style={{
            top: rect.top - margen,
            left: rect.left - margen,
            width: rect.width + margen * 2,
            height: rect.height + margen * 2,
            boxShadow: '0 0 0 9999px rgba(37, 36, 34, 0.62)',
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-carbon-950/60" />
      )}

      <div
        ref={tarjeta}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-paso"
        className="absolute animate-aparecer rounded-2xl bg-white p-5 text-carbon-900 shadow-2xl outline-none"
        style={
          rect
            ? {
                width: Math.min(ancho, vw - 24),
                left: vw < ancho + 24 ? 12 : izquierda,
                ...(grande ? { bottom: 16 } : abajo ? { top: Math.min(rect.top + rect.height + margen + 14, vh - 220) } : { bottom: Math.max(vh - rect.top + margen + 14, 12) }),
              }
            : { width: Math.min(ancho, vw - 24), left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }
        }
      >
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-marca-50 px-2.5 py-0.5 text-xs font-bold text-marca-700">Paso {paso + 1} de {pasos.length}</span>
          <button type="button" onClick={terminar} className="text-xs font-semibold text-carbon-500 hover:text-marca-700">Omitir recorrido</button>
        </div>
        <h3 id="titulo-paso" className="mt-3 text-lg font-extrabold tracking-tight text-carbon-950">{actual!.titulo}</h3>
        <p className="mt-1 text-sm leading-relaxed text-carbon-700">{actual!.texto}</p>
        <div className="mt-4 flex items-center gap-1" aria-hidden>
          {pasos.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === paso ? 'w-5 bg-marca-600' : i < paso ? 'w-1.5 bg-marca-300' : 'w-1.5 bg-carbon-200'}`} />
          ))}
        </div>
        <div className="mt-4 flex justify-between gap-2">
          <button
            type="button"
            disabled={paso === 0}
            onClick={() => setPaso(paso - 1)}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-carbon-700 hover:bg-carbon-100 disabled:invisible"
          >
            ← Anterior
          </button>
          <button
            type="button"
            onClick={() => (esUltimo ? terminar() : setPaso(paso + 1))}
            className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700"
          >
            {esUltimo ? '¡Listo!' : 'Siguiente →'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Botón "?" del encabezado para repetir el recorrido. */
export function BotonAyuda() {
  return (
    <button
      type="button"
      data-tour="ayuda"
      aria-label="Ver el recorrido guiado"
      title="Ver el recorrido guiado"
      onClick={() => window.dispatchEvent(new Event(EVENTO_RECORRIDO))}
      className="grid h-9 w-9 place-items-center rounded-lg border border-carbon-300 text-base font-bold text-carbon-700 hover:bg-carbon-100"
    >
      ?
    </button>
  );
}
