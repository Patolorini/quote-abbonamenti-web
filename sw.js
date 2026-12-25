// Tiene l'app disponibile anche senza internet. Cambia VERSION a ogni aggiornamento.
const VERSION = "quote-v44";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("quote-") && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Prima prova la rete (così arrivano gli aggiornamenti); se la rete non risponde entro 3 secondi, è assente o risponde con un errore del server (5xx) usa la copia salvata.
const NET_TIMEOUT = 3000;
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin || /\.mp4$/.test(new URL(e.request.url).pathname)) return; // il video lo gestisce il browser
  const fromCache = () => caches.match(e.request, { cacheName: VERSION, ignoreSearch: e.request.mode === "navigate" })
    .then((r) => r || (e.request.mode === "navigate" ? caches.match("./index.html", { cacheName: VERSION }) : undefined));
  const net = fetch(e.request, { cache: "no-cache" }).then((r) => {
    if (r.ok && r.type === "basic" && !new URL(e.request.url).search) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return r;
  });
  const timeout = new Promise((res) => setTimeout(() => res(null), NET_TIMEOUT));
  e.respondWith(
    Promise.race([net.then((r) => (r.status >= 500 ? null : r), () => null), timeout]).then((r) => r || fromCache().then((c) => c || net.catch(() => Response.error())))
  );
});
