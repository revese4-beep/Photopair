// 싱크메모 서비스 워커: 앱 파일을 보관해 인터넷 없이도 열리게 한다. 메모 내용은 다루지 않는다.
const CACHE = 'syncmemo-app-v2.0';
const FILES = ['./', 'sync.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('syncmemo-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
// 같은 주소의 앱 파일만: 인터넷 먼저, 안 되면 보관본
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(c => fetch(e.request).then(r => {
    if (r.ok) c.put(e.request, r.clone());
    return r;
  }).catch(() => c.match(e.request, {ignoreSearch: true}).then(r => r || (e.request.mode === 'navigate' ? c.match('./') : Response.error())))));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(ws => (ws.length ? ws[0].focus() : self.clients.openWindow('./'))));
});
