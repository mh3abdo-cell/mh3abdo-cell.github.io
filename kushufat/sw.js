/* كشوفات المواقع — Service Worker: يعمل أوفلاين بالكامل. كل المسارات نسبية (يدعم النشر في مجلد فرعي). */
var VERSION = "1.0.0";
var SHELL_CACHE = "kushufat-shell-" + VERSION;
var RUNTIME_CACHE = "kushufat-runtime-" + VERSION;

var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/css/app.css",
  "./assets/js/app.js",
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
    })
    /* لا نستدعي skipWaiting هنا: النسخة الجديدة تنتظر لحدي ما المستخدم يضغط «تحديث» */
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

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* صفحات التنقل: الشبكة أولاً (عشان التحديثات توصل)، والكاش لو ما في نت */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(SHELL_CACHE).then(function (c) { c.put(new URL("./index.html", self.registration.scope).href, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(new URL("./index.html", self.registration.scope).href).then(function (hit) {
          return hit || caches.match(new URL("./", self.registration.scope).href);
        });
      })
    );
    return;
  }

  /* باقي الملفات (بما فيها محرّك OCR اللي بيتحمّل عند الطلب): الكاش أولاً ثم الشبكة مع التخزين */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === "basic") {
          var copy = res.clone();
          caches.open(RUNTIME_CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
