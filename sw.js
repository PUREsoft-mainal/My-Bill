const CACHE_NAME = "factory-bill-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./delete-handler.js",
  "./logo.png",
  "./manifest.json"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
});

self.addEventListener("fetch", e => {
  // عدم تخزين طلبات جوجل درايف لضمان تحديث البيانات الحية
  if (e.request.url.includes("https://google.com")) return;
  e.respondWith(
    caches.match(e.request).then(res => res || fetch(e.request))
  );
});
