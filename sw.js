// Works offline: fresh files when online, saved copies when not.
const NAME = 'sumo-2', FILES = ['./', 'index.html', 'engine.js', 'screen.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'fonts/archivo.woff2', 'icon-192.png', 'icon-512.png'];
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME && n.startsWith('sumo-')).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(NAME).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request))); });
