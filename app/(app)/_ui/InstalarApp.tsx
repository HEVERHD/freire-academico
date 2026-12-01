'use client';

import { useEffect, useState } from 'react';

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const CLAVE = 'freire-instalar-cerrado';

/**
 * Invitación a instalar la app (PWA). En Android/Chrome usa el aviso nativo;
 * en iPhone explica el paso manual. Se puede cerrar y no vuelve a salir (preferencia local).
 */
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  const [ios, setIos] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const instalada = window.matchMedia('(display-mode: standalone)').matches;
    let cerrado = false;
    try { cerrado = localStorage.getItem(CLAVE) === '1'; } catch { /* sin almacenamiento */ }
    if (instalada || cerrado) return;
    const esIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (esIos) { setIos(true); setVisible(true); }
    const alPedir = (e: Event) => { e.preventDefault(); setEvento(e as EventoInstalacion); setVisible(true); };
    window.addEventListener('beforeinstallprompt', alPedir);
    return () => window.removeEventListener('beforeinstallprompt', alPedir);
  }, []);

  if (!visible) return null;
  const cerrar = () => {
    setVisible(false);
    try { localStorage.setItem(CLAVE, '1'); } catch { /* sin almacenamiento */ }
  };
  return (
    <div className="mb-6 flex items-center gap-3 rounded-2xl border border-dorado-200 bg-dorado-50 p-3 sm:p-4">
      <img src="/marca/icono-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold text-carbon-950">Instala la app del colegio</p>
        <p className="text-carbon-700">{ios ? 'En Safari toca Compartir → «Agregar a inicio».' : 'Ábrela desde tu pantalla de inicio, como cualquier app.'}</p>
      </div>
      {evento ? (
        <button
          type="button"
          onClick={async () => { await evento.prompt(); await evento.userChoice; setEvento(null); cerrar(); }}
          className="shrink-0 rounded-lg bg-marca-600 px-3 py-2 text-sm font-semibold text-white hover:bg-marca-700"
        >
          Instalar
        </button>
      ) : null}
      <button type="button" onClick={cerrar} aria-label="Cerrar" className="shrink-0 px-1 text-carbon-500 hover:text-carbon-900">✕</button>
    </div>
  );
}
