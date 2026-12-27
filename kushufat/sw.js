/* كشوفات المواقع — Service Worker: يعمل أوفلاين بالكامل. كل المسارات نسبية (يدعم النشر في مجلد فرعي). */
var VERSION = "3.1.0";
var SHELL_CACHE = "kushufat-shell-" + VERSION;
var RUNTIME_CACHE = "kushufat-runtime-" + VERSION;

var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/css/app.css",
  "./assets/js/i18n.js",
  "./assets/js/xlsx-export.js",
  "./assets/js/firebase-bundle.js",
  "./assets/js/app.js",
  "./assets/js/cloud.js",
  "./assets/fonts/cairo-arabic.woff2",
  "./assets/fonts/cairo-latin.woff2",
  "./icons/icon.svg",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-192.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (path) {
        var url = new URL(path, self.registration.scope).href;
        return fetch(new Request(url, { cache: "reload" })).then(function (res) {
          if (!res.ok) throw new Error("precache failed: " + path);
          return cache.put(url, res);
        });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf("kushufat-") === 0 && k !== SHELL_CACHE && k !== RUNTIME_CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isFreshAsset(req, url) {
  if (req.mode === "navigate" || req.destination === "document") return true;
  var p = url.pathname;
  return /\.(?:html|js|css)$/i.test(p);
}

function cacheKeyFor(url) {
  // خزّن بدون ?v= حتى تتطابق النسخ المخزّنة مع الطلبات
  var clean = new URL(url.href);
  clean.search = "";
  clean.hash = "";
  return clean.href;
}

function networkFirst(req, fallbackUrl) {
  return fetch(req, { cache: "no-cache" }).then(function (res) {
    if (res && res.ok && (res.type === "basic" || res.type === "default")) {
      var copy = res.clone();
      var key = fallbackUrl || cacheKeyFor(new URL(req.url));
      caches.open(SHELL_CACHE).then(function (c) { c.put(key, copy); });
    }
    return res;
  }).catch(function () {
    var key = fallbackUrl || cacheKeyFor(new URL(req.url));
    return caches.match(key).then(function (hit) {
      if (hit) return hit;
      return caches.match(req, { ignoreSearch: true }).then(function (hit2) {
        return hit2 || Response.error();
      });
    });
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate" || req.destination === "document") {
    var indexUrl = new URL("./index.html", self.registration.scope).href;
    event.respondWith(
      networkFirst(req, indexUrl).then(function (res) {
        if (res && res.ok) return res;
        return caches.match(new URL("./", self.registration.scope).href).then(function (hit) {
          return hit || res;
        });
      })
    );
    return;
  }

  if (isFreshAsset(req, url)) {
    event.respondWith(networkFirst(req));
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === "basic") {
          var copy = res.clone();
          caches.open(RUNTIME_CACHE).then(function (c) { c.put(cacheKeyFor(url), copy); });
        }
        return res;
      });
    })
  );
});
