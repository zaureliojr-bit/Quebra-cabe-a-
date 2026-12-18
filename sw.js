/* Service worker do Quebra-cabeça
 *
 * - A página (index.html) é buscada primeiro na internet, para pegar a versão
 *   mais nova. Sem internet (ou se demorar mais de 3 s), usa a cópia guardada.
 * - Fonte, ícones e manifesto vêm direto da cópia guardada (abre na hora).
 *
 * Ao trocar a fonte ou os ícones, aumente VERSION para o tablet baixar de novo.
 * Mudanças só no index.html chegam sozinhas, sem mexer aqui.
 */
const VERSION = 'v1';
const CACHE = 'quebra-cabeca-' + VERSION;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'fonts/fredoka-latin.woff2',
  'icons/icon.svg',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('quebra-cabeca-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Internet primeiro, com limite de tempo; se falhar, cópia guardada */
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
    ]);
    if (response.ok) cache.put('index.html', response.clone());
    return response;
  } catch {
    return (await cache.match('index.html')) || (await cache.match('./')) || Response.error();
  }
}

/* Cópia guardada primeiro; se não tiver, busca e guarda */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, {ignoreSearch: true});
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;   // nada de fora é usado, mas por garantia

  if (request.mode === 'navigate') event.respondWith(networkFirst(request));
  else event.respondWith(cacheFirst(request));
});
