// Prep 3 Plus service worker: full offline app after first load.
var V = 'prep3-v7';
var CORE = [
  './',
  'index.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (k) { return k === V ? undefined : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u;
  try { u = new URL(e.request.url); } catch (x) { return; }
  // Firebase SDK: cache-first (versioned URLs).
  if (u.hostname === 'www.gstatic.com') {
    e.respondWith(caches.match(e.request).then(function (r) {
      return r || fetch(e.request).then(function (n) {
        var cp = n.clone();
        caches.open(V).then(function (c) { c.put(e.request, cp); });
        return n;
      });
    }));
    return;
  }
  // Never cache the sign-in handoff page or anything carrying a one-time sign-in code.
  if (u.pathname.indexOf('applink') >= 0 || u.search.indexOf('oobCode') >= 0) return;
  // Same origin (the app itself): network-first so updates arrive, cache fallback offline.
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(function (n) {
      if (n && n.ok) {
        var cp = n.clone();
        caches.open(V).then(function (c) { c.put(e.request, cp); });
      }
      return n;
    }).catch(function () {
      return caches.match(e.request).then(function (r) {
        return r || caches.match('index.html');
      });
    }));
    return;
  }
  // Everything else (Firestore, Auth, AI worker, WhatsApp): network only, never cached.
});
