import type { MetadataRoute } from 'next';

/** Manifiesto de la app instalable (PWA). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Centro de Enseñanza Freire · Plataforma académica',
    short_name: 'Freire',
    description: 'Notas, asistencia, observaciones y boletines del Centro de Enseñanza Freire.',
    lang: 'es-CO',
    start_url: '/panel',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F8F7F4',
    theme_color: '#DB161E',
    icons: [
      { src: '/marca/icono-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/marca/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/marca/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
