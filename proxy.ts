import { NextResponse, type NextRequest } from 'next/server';

/**
 * Nonce por petición y CSP estricta (guía de Next.js 16).
 * El acceso a /panel lo controla su layout (sesión) y la API (sesión + rol + objeto).
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const esDev = process.env.NODE_ENV === 'development';
  const esHttps = request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${esDev ? " 'unsafe-eval'" : ''}`,
    // En desarrollo, el overlay de Next inyecta estilos en línea; producción queda estricta.
    // Conserva nonce para etiquetas <style>; unsafe-inline como fallback para navegadores
    // antiguos que no implementan style-src-attr (los modernos aplican esa directiva abajo).
    esDev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}' 'unsafe-inline'`,
    // Atributos style="" (anchos de barras y gráficas calculados en el servidor). React escapa su contenido;
    // no habilita <style> ni scripts en línea.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'", // service worker de la app instalable
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    esHttps ? 'upgrade-insecure-requests' : '',
  ].filter(Boolean).join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|marca/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
