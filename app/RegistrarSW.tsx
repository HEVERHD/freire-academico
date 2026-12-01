'use client';

import { useEffect } from 'react';

/**
 * Registra el service worker de la app instalable (no guarda datos; ver public/sw.js).
 * Solo en producción: en desarrollo los archivos de /_next/static no llevan hash y el caché
 * serviría código viejo, así que ahí se desregistra y se limpia.
 */
export function RegistrarSW() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      return;
    }
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
    if ('caches' in window) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
  }, []);
  return null;
}
