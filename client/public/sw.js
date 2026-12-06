// NÃO SE MEXA! — service worker (PWA, v1.3.1).
// Guarda os arquivos estáticos do jogo para abrir rápido e funcionar como app na tela inicial.
// NÃO mexe na conexão do jogo: WebSocket (/ws), /health, vídeos (.mp4 com Range) e outros sites passam direto.
const VERSION = 'nsm-1.3.1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).catch(() => { }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('nsm-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.endsWith('/ws') || p.endsWith('/health') || p.startsWith('/eva') || p.endsWith('.mp4') || p.endsWith('sw.js')) return;
  // páginas: rede primeiro (versão nova assim que publicada), cache se estiver sem internet
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put('./index.html', cp)).catch(() => { }); return r; })
      .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))));
    return;
  }
  // /assets/* têm hash no nome (nunca mudam): cache primeiro
  if (p.includes('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); } return r; })));
    return;
  }
  // demais estáticos (ícones, json, licenças): rede, com cópia de reserva
  e.respondWith(fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); } return r; }).catch(() => caches.match(req)));
});
