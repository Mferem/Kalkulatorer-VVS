// VVS-kalkulatorer
// Enkel service worker: cacher app-skallet slik at nettleseren tilbyr
// installasjon ("Last ned"/"Installer app"), og siden virker offline etterpå.

const CACHE_NAME = "vvs-kalkulatorer-v2";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/calculators.js",
  "./js/app.js",
  "./assets/navn-mork-bakgrunn.svg",
  "./assets/fjaer-farge.svg",
  "./assets/fjaer-mork-bakgrunn.svg",
  "./fonts/schibsted-grotesk-400.woff2",
  "./fonts/schibsted-grotesk-600.woff2",
  "./fonts/schibsted-grotesk-700.woff2",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-512-maskable.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

// Alle appene på samme adresse (github.io) deler lager. Slett bare denne appens egne, gamle lagre,
// ellers forsvinner blant annet bildene i Sprinklerkontroll.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names.filter((n) => n.startsWith("vvs-kalkulatorer-") && n !== CACHE_NAME).map((n) => caches.delete(n))
      )
    ).then(() => self.clients.claim())
  );
});

// Cache-first for alt i app-skallet, med nettverk som fallback/oppdatering.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
