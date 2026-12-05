'use client';

import { useEffect, useRef, useState } from 'react';

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Hace aparecer al hacer scroll los elementos con data-revelar (data-retraso="ms" para escalonar).
 * Sin JS o con «reducir movimiento» todo se ve normal: solo se ocultan los que están fuera de pantalla al cargar.
 */
export function AnimarAlScroll() {
  useEffect(() => {
    if (sinMovimiento() || !('IntersectionObserver' in window)) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          e.target.classList.remove('revelar-oculto');
          observador.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    document.querySelectorAll<HTMLElement>('[data-revelar]').forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.style.transitionDelay = `${Number(el.dataset.retraso) || 0}ms`;
      el.classList.add('revelar-oculto');
      observador.observe(el);
    });
    return () => observador.disconnect();
  }, []);
  return null;
}

/** Número que cuenta desde 0 cuando entra en pantalla. En el servidor (y sin JS) se ve el valor final. */
export function Contador({ valor }: { valor: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [mostrado, setMostrado] = useState(valor);

  useEffect(() => {
    const el = ref.current;
    if (!el || sinMovimiento() || !('IntersectionObserver' in window)) return;
    let cuadro = 0;
    setMostrado(0);
    const observador = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      observador.disconnect();
      const inicio = performance.now();
      const paso = (t: number) => {
        const avance = Math.min(1, (t - inicio) / 1400);
        setMostrado(Math.round(valor * (1 - (1 - avance) ** 3)));
        if (avance < 1) cuadro = requestAnimationFrame(paso);
      };
      cuadro = requestAnimationFrame(paso);
    });
    observador.observe(el);
    return () => { observador.disconnect(); cancelAnimationFrame(cuadro); };
  }, [valor]);

  return <span ref={ref} className="tabular-nums">{mostrado.toLocaleString('es-CO')}</span>;
}

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Botón «Instalar» con el aviso nativo del navegador; solo aparece donde el navegador lo ofrece. */
export function BotonInstalar() {
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  useEffect(() => {
    const alPedir = (e: Event) => { e.preventDefault(); setEvento(e as EventoInstalacion); };
    window.addEventListener('beforeinstallprompt', alPedir);
    return () => window.removeEventListener('beforeinstallprompt', alPedir);
  }, []);
  if (!evento) return null;
  return (
    <button
      type="button"
      onClick={async () => { await evento.prompt(); await evento.userChoice; setEvento(null); }}
      className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-bold text-marca-700 shadow-lg shadow-marca-950/30 transition hover:bg-dorado-100"
    >
      Instalar ahora
    </button>
  );
}
