const CACHE_NAME = "factory-bill-v2"; // قم بتغيير الرقم (v3, v4...) مع كل تحديث مستقبلي
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./delete-handler.js",
  "./logo.png",
  "./manifest.json"
];

// تثبيت النسخة الجديدة فوراً دون انتظار
self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
});

// حذف جميع النسخ القديمة من ذاكرة المتصفح تلقائياً
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// جلب التحديثات من الشبكة أولاً، والرجوع للكاش فقط عند انقطاع الإنترنت
self.addEventListener("fetch", e => {
  if (e.request.url.includes("https://script.google.com")) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const resClone = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, resClone));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
