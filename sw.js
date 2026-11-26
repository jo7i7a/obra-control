/* OBRA CONTROL — Service Worker
   Solo almacena en caché los archivos de la app. Los datos viven en IndexedDB y
   NO se tocan al actualizar: cambiar VERSION solo renueva el código. */
const VERSION = 'obra-control-v1.2.0';
const ARCHIVOS = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/core.js', './js/plan.js', './js/db.js', './js/reports.js', './js/app.js',
  './vendor/jspdf.umd.min.js', './vendor/jspdf.plugin.autotable.min.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './fonts/barlow-condensed-latin-600-normal.woff2', './fonts/barlow-condensed-latin-700-normal.woff2',
  './fonts/barlow-latin-400-normal.woff2', './fonts/barlow-latin-500-normal.woff2', './fonts/barlow-latin-600-normal.woff2',
  './fonts/jetbrains-mono-latin-500-normal.woff2', './fonts/jetbrains-mono-latin-700-normal.woff2'
];
self.addEventListener('install', e => {
  // cache:'reload' evita copiar archivos viejos de la caché HTTP (GitHub Pages usa max-age=600)
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('obra-control-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data && e.data.tipo === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Navegación: la app abre siempre desde el teléfono (instantáneo aunque no haya señal en obra).
  // Las versiones nuevas llegan por la actualización del service worker.
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(VERSION).then(c => c.match('./index.html')).then(r => r || fetch(req)));
    return;
  }
  // Recursos: caché primero
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(resp => {
    if (resp.ok) { const copia = resp.clone(); caches.open(VERSION).then(c => c.put(req, copia)); }
    return resp;
  })));
});
