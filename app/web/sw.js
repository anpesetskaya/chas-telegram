// Работа без сети: сначала пробуем сеть, чтобы правки доходили сразу, потом сохранённую копию
const CACHE = 'chas-__VERSION__';
const FILES = ['__FILES__'];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('chas-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const saved = () => caches.match(e.request.mode === 'navigate' ? './' : e.request);
  const net = fetch(e.request).then((r) => (r.ok ? r : saved().then((x) => x || r)));
  // при очень медленной сети не ждём дольше 3 секунд
  const slow = new Promise((ok) => setTimeout(() => saved().then((x) => x && ok(x)), 3000));
  e.respondWith(Promise.race([net, slow]).catch(() => saved().then((x) => x || Response.error())));
});
