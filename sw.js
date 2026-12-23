/* ماركت بيتي — tiny service worker: shell cached, catalogue refreshed from the network */
var V = 'mb-v2';
var SHELL = ['./', './app.css', './app.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

function cachePut(key, res) {
  try {
    var c = res.clone();
    caches.open(V).then(function (x) { x.put(key, c); }).catch(function () {});
  } catch (e) {}
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return fetch(u, { cache: 'reload' }).then(function (r) {
          if (r && r.ok) return c.put(u, r);
        }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u;
  try { u = new URL(req.url); } catch (err) { return; }

  if (u.origin === self.location.origin) {
    if (req.mode === 'navigate') {
      /* network first, cached shell as the fallback — never fail the navigation */
      e.respondWith(
        fetch(req).then(function (res) {
          if (res && res.ok) cachePut('./', res);
          return res;
        }).catch(function () {
          return caches.match('./').then(function (r) {
            return r || new Response(
              '<!doctype html><meta charset="utf-8"><title>ماركت بيتي</title>' +
              '<body style="font-family:system-ui;padding:32px;text-align:center;direction:rtl">' +
              '<h2>مفيش نت دلوقتي</h2><p>جرّب تاني بعد شوية.</p>' +
              '<button onclick="location.reload()" style="padding:12px 22px;border-radius:14px;border:0;background:#14532D;color:#fff;font-size:16px">جرب تاني</button>',
              { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          });
        })
      );
      return;
    }
    e.respondWith(
      caches.match(req).then(function (r) {
        return r || fetch(req).then(function (res) {
          if (res && res.ok) cachePut(req, res);
          return res;
        }).catch(function () { return r; });
      })
    );
    return;
  }

  if (/(^|\.)supabase\.co$/.test(u.hostname)) {
    var key = new Request(u.origin + u.pathname);
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) cachePut(key, res);
        return res;
      }).catch(function () { return caches.match(key); })
    );
  }
});
