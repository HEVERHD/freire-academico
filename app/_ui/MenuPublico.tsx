'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icono, LISTA_PERFILES, PERFILES_ACCESO } from './publico.tsx';

const SECCIONES = [
  { href: '#funciones', texto: 'La plataforma' },
  { href: '#por-dentro', texto: 'Cómo se ve' },
  { href: '#perfiles', texto: 'Para la comunidad' },
  { href: '#preguntas', texto: 'Preguntas' },
];

const Flecha = ({ d, className = 'h-5 w-5' }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}><path d={d} /></svg>
);

/**
 * Navegación de la landing, fija arriba: transparente sobre la portada y translúcida al bajar.
 * El ingreso no está en la portada: se llega por «Acceso» → perfil → /ingresar.
 * Escritorio: menú desplegable. Celular: panel lateral con submenú (como el sitio del colegio).
 */
export function MenuPublico() {
  const [desplegado, setDesplegado] = useState(false);
  const [panel, setPanel] = useState<'cerrado' | 'principal' | 'acceso'>('cerrado');
  const [bajo, setBajo] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const alScroll = () => setBajo(window.scrollY > 24);
    alScroll();
    window.addEventListener('scroll', alScroll, { passive: true });
    return () => window.removeEventListener('scroll', alScroll);
  }, []);

  useEffect(() => {
    if (!desplegado && panel === 'cerrado') return;
    const alClic = (e: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setDesplegado(false);
    };
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setDesplegado(false); setPanel('cerrado'); }
    };
    document.addEventListener('mousedown', alClic);
    document.addEventListener('keydown', alTecla);
    return () => {
      document.removeEventListener('mousedown', alClic);
      document.removeEventListener('keydown', alTecla);
    };
  }, [desplegado, panel]);

  // Sin scroll de fondo mientras el panel del celular está abierto.
  useEffect(() => {
    if (panel === 'cerrado') return;
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previo; };
  }, [panel]);

  const texto = bajo ? 'text-carbon-700 hover:text-marca-700 dark:text-carbon-200 dark:hover:text-white' : 'text-white/85 hover:text-white';

  return (
    // Sin backdrop-filter en <header>: haría de contenedor del panel fijo del celular. El desenfoque va en una capa aparte.
    <header className="fixed inset-x-0 top-0 z-40">
      <div
        aria-hidden
        className={`absolute inset-0 transition duration-300 ${
          bajo ? 'border-b border-carbon-200/70 bg-white/85 shadow-sm backdrop-blur-lg dark:border-carbon-800 dark:bg-carbon-950/85' : 'border-b border-transparent'
        }`}
      />
      <nav aria-label="Navegación principal" className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-5 px-4 text-sm font-semibold sm:h-[72px]">
        <a
          href="#inicio"
          className={`flex items-center gap-2 rounded-xl transition duration-300 ${bajo ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'}`}
          tabIndex={bajo ? 0 : -1}
          aria-hidden={!bajo}
        >
          <img src="/marca/logo-freire-512.png" alt="" width={36} height={36} className="h-9 w-9" />
          <span className="leading-tight">
            <span className="block text-[10px] font-semibold tracking-[0.18em] text-marca-600 uppercase dark:text-marca-400">Plataforma académica</span>
            <span className="block font-bold text-carbon-950 dark:text-white">Centro Freire</span>
          </span>
        </a>

        {/* Escritorio */}
        <div className="hidden items-center gap-6 md:flex">
          {SECCIONES.map((s) => (
            <a key={s.href} href={s.href} className={`transition ${texto}`}>{s.texto}</a>
          ))}
          <div ref={contenedor} className="relative">
            <button
              type="button"
              aria-expanded={desplegado}
              aria-controls="menu-acceso"
              onClick={() => setDesplegado((v) => !v)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                bajo ? 'bg-marca-600 text-white hover:bg-marca-700 focus-visible:outline-marca-600' : 'bg-white text-marca-700 hover:bg-dorado-100 focus-visible:outline-white'
              }`}
            >
              <Icono nombre="candado" className="h-4 w-4" />
              Acceso
              <Flecha d="m6 9 6 6 6-6" className={`h-4 w-4 transition ${desplegado ? 'rotate-180' : ''}`} />
            </button>
            {desplegado ? (
              <div id="menu-acceso" className="absolute right-0 z-30 mt-3 w-80 origin-top-right animate-aparecer rounded-2xl bg-white p-2 text-carbon-900 shadow-2xl shadow-marca-950/30 ring-1 ring-black/5 [animation-duration:0.25s] dark:bg-carbon-900 dark:text-white dark:ring-white/10">
                <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wider text-carbon-500 uppercase dark:text-carbon-400">¿Quién eres?</p>
                <ul>
                  {LISTA_PERFILES.map((clave) => {
                    const p = PERFILES_ACCESO[clave];
                    return (
                      <li key={clave}>
                        <Link
                          href={`/ingresar?perfil=${clave}`}
                          onClick={() => setDesplegado(false)}
                          className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-marca-50 focus-visible:bg-marca-50 focus-visible:outline-none dark:hover:bg-white/5 dark:focus-visible:bg-white/5"
                        >
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-marca-50 text-marca-600 transition group-hover:bg-marca-600 group-hover:text-white dark:bg-marca-950/60 dark:text-marca-300">
                            <Icono nombre={p.icono} className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-bold text-carbon-950 dark:text-white">{p.titulo}</span>
                            <span className="block truncate text-xs font-normal text-carbon-600 dark:text-carbon-400">{p.lema}</span>
                          </span>
                          <Icono nombre="flecha" className="h-4 w-4 text-carbon-400 transition group-hover:translate-x-0.5 group-hover:text-marca-600" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        {/* Celular */}
        <button
          type="button"
          onClick={() => setPanel('principal')}
          aria-label="Abrir menú"
          aria-expanded={panel !== 'cerrado'}
          className={`grid h-11 w-11 place-items-center rounded-xl ring-1 transition md:hidden ${
            bajo ? 'bg-marca-600 text-white ring-marca-600' : 'bg-white/15 text-white ring-white/30 backdrop-blur'
          }`}
        >
          <Flecha d="M4 7h16M4 12h16M4 17h16" className="h-6 w-6" />
        </button>
      </nav>

      {panel !== 'cerrado' ? (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <button type="button" aria-label="Cerrar menú" onClick={() => setPanel('cerrado')} className="absolute inset-0 bg-carbon-950/60 backdrop-blur-sm" />
          <div className="absolute inset-y-0 right-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-white text-carbon-900 shadow-2xl dark:bg-carbon-950 dark:text-white">
            <div className="h-1 bg-marca-600" />
            <div className="flex items-center justify-between px-5 py-4">
              {panel === 'acceso' ? (
                <button type="button" onClick={() => setPanel('principal')} className="flex items-center gap-1 rounded-lg py-1 font-bold text-marca-700 dark:text-marca-400">
                  <Flecha d="m15 6-6 6 6 6" />
                  Acceso
                </button>
              ) : (
                <span className="flex items-center gap-2 font-bold">
                  <img src="/marca/logo-freire-512.png" alt="" width={32} height={32} className="h-8 w-8" />
                  Centro de Enseñanza Freire
                </span>
              )}
              <button type="button" onClick={() => setPanel('cerrado')} aria-label="Cerrar menú" className="grid h-10 w-10 place-items-center rounded-xl text-carbon-700 hover:bg-carbon-100 dark:text-carbon-300 dark:hover:bg-white/10">
                <Flecha d="M6 6l12 12M18 6 6 18" className="h-6 w-6" />
              </button>
            </div>

            {panel === 'principal' ? (
              <ul className="border-t border-carbon-100 text-base dark:border-white/10">
                {SECCIONES.map((s) => (
                  <li key={s.href} className="border-b border-carbon-100 dark:border-white/10">
                    <a href={s.href} onClick={() => setPanel('cerrado')} className="block px-5 py-4 font-semibold hover:bg-carbon-50 dark:hover:bg-white/5">{s.texto}</a>
                  </li>
                ))}
                <li className="border-b border-carbon-100 dark:border-white/10">
                  <button type="button" onClick={() => setPanel('acceso')} className="flex w-full items-center justify-between px-5 py-4 font-bold text-marca-700 hover:bg-marca-50 dark:text-marca-400 dark:hover:bg-white/5">
                    <span className="flex items-center gap-2"><Icono nombre="candado" className="h-5 w-5" /> Acceso a la plataforma</span>
                    <Flecha d="m9 6 6 6-6 6" />
                  </button>
                </li>
              </ul>
            ) : (
              <div className="animate-aparecer border-t border-carbon-100 px-4 py-4 [animation-duration:0.3s] dark:border-white/10">
                <p className="px-1 pb-3 text-sm text-carbon-600 dark:text-carbon-400">Elige tu perfil para ingresar.</p>
                <ul className="space-y-2">
                  {LISTA_PERFILES.map((clave) => {
                    const p = PERFILES_ACCESO[clave];
                    return (
                      <li key={clave}>
                        <Link href={`/ingresar?perfil=${clave}`} onClick={() => setPanel('cerrado')} className="flex items-center gap-3 rounded-2xl border border-carbon-200 p-3 transition active:scale-[0.98] hover:border-marca-200 hover:bg-marca-50 dark:border-white/10 dark:hover:bg-white/5">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-marca-600 text-white">
                            <Icono nombre={p.icono} className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-bold text-carbon-950 dark:text-white">{p.titulo}</span>
                            <span className="block text-xs text-carbon-600 dark:text-carbon-400">{p.lema}</span>
                          </span>
                          <Icono nombre="flecha" className="h-4 w-4 text-carbon-400" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
