// Macht die App offline nutzbar. Mit gutem Internet wird die neueste Version geladen.
const CACHE = 'stunden-1';
const DATEIEN = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const netz = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    // Fehlerseite vom Hoster (z. B. Seite pausiert): lieber die gespeicherte Version zeigen
    if (!r.ok || r.redirected) throw Error('Hoster antwortet nicht richtig');
    await (await caches.open(CACHE)).put(e.request, r.clone());
    return r;
  });
  e.waitUntil(netz.catch(() => {}));
  const gespeichert = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
  // Bei schlechtem Empfang nach 2 Sekunden die gespeicherte Version nehmen
  const warten = new Promise(ok => setTimeout(ok, 2000)).then(gespeichert).then(r => r || netz);
  e.respondWith(Promise.race([netz, warten]).catch(() => gespeichert().then(r => r || Response.error())));
});
