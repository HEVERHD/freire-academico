'use client';

import { useEffect } from 'react';

/** Registra el service worker de la app instalable (no guarda datos; ver public/sw.js). */
export function RegistrarSW() {
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }, []);
  return null;
}
