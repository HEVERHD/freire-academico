import type { NextConfig } from 'next';

// Cabeceras de seguridad para todas las rutas. La CSP (con nonce) la pone proxy.ts.
const seguridad = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' }, // datos de menores: nada indexable
];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Vercel crea sus propias funciones; standalone se reserva para despliegues en contenedor.
  ...(process.env.VERCEL ? {} : { output: 'standalone' as const }),
  images: { unoptimized: true },
  async headers() {
    return [
      { source: '/:path*', headers: seguridad },
      // El service worker siempre se revisa en la red (actualizaciones inmediatas).
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Content-Type', value: 'application/javascript; charset=utf-8' }] },
    ];
  },
};

export default config;
