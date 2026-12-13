/* sw.js — خدمة العمل بدون إنترنت.
   بيخزّن كل ملفات التطبيق أول ما يتثبّت، فالموقع بيفتح ويشتغل كامل من غير شبكة. */

const VERSION = 'mudhakir-v3';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'favicon.svg',
  'assets/styles.css',
  'assets/fonts/cairo-400-arabic.woff2',
  'assets/fonts/cairo-400-latin.woff2',
  'assets/fonts/cairo-600-arabic.woff2',
  'assets/fonts/cairo-600-latin.woff2',
  'assets/fonts/cairo-800-arabic.woff2',
  'assets/fonts/cairo-800-latin.woff2',
  'src/app.js',
  'src/engine.js',
  'src/providers.js',
  'src/ocr.js',
  'src/sample.js',
  'vendor/tesseract/tesseract.esm.min.js',
  'vendor/tesseract/worker.min.js',
  'vendor/tesseract/tesseract-core-simd-lstm.wasm.js',
  'vendor/tesseract/tesseract-core-lstm.wasm.js',
  'vendor/tesseract/ara.traineddata',
  'samples/lesson-photo.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon-180.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // ملف الـ wasm core بيتحمّل من CDN مطابق بالبايت لما النسخة المحلية تكون ناقصة،
    // فبنخزنه أول ما يتحمّل عشان قراءة الصور تكمّل أوفلاين بعد كده.
    if (url.hostname === 'cdn.jsdelivr.net') {
      event.respondWith(
        caches.match(req).then((hit) => hit || fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }))
      );
    }
    return; // أي طلب تاني برّه الموقع (زي خدمة الموديل اللغوي) بيمشي على الشبكة ومش بيتخزن
  }

  // صفحات: جرّب الشبكة الأول عشان التحديثات تظهر، ولو مفيش شبكة ارجع للنسخة المخزنة
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('index.html', copy));
          return res;
        })
        .catch(() => caches.match('index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // ملفات ثابتة: المخزّن الأول
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
