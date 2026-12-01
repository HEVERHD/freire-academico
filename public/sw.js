/*
 * Service worker de la app instalable.
 * Privacidad primero: NUNCA guarda páginas ni respuestas con datos (notas, estudiantes, API).
 * Solo guarda archivos estáticos públicos (JS/CSS de Next, logo) y una página "sin conexión".
 */
const VERSION = 'freire-v1';
const ESTATICOS = ['/offline.html', '/marca/logo-freire-512.png', '/marca/icono-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ESTATICOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Páginas: siempre de la red; si no hay conexión, la página "sin conexión" (no se guarda la página real).
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  // Estáticos públicos con nombre versionado: primero caché.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/marca/')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copia = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copia));
            }
            return res;
          }),
      ),
    );
  }
  // Todo lo demás (API, datos): pasa directo a la red, sin caché.
});
