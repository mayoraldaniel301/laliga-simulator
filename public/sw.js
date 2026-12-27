// Service worker de la PWA: caché del shell y de los recursos con hash.
// Estrategia: navegación network-first con respaldo en caché; recursos
// estáticos cache-first y se guardan al vuelo la primera vez.
const CACHE = "laliga-sim-v4";
// Los escudos reales se precargan para que la app funcione sin conexión
// (Bloque G, Punto 2). Si falta alguno, addAll falla entero: se precargan
// en un segundo intento sin el que falle.
const ESCUDOS = [
  "./escudos/ala.svg", "./escudos/ath.svg", "./escudos/atm.svg", "./escudos/bar.svg",
  "./escudos/bet.png", "./escudos/cel.svg", "./escudos/dep.svg", "./escudos/elc.svg",
  "./escudos/esp.svg", "./escudos/get.png", "./escudos/lev.svg", "./escudos/mal.svg",
  "./escudos/osa.svg", "./escudos/rac.svg", "./escudos/ray.svg", "./escudos/rma.svg",
  "./escudos/rso.svg", "./escudos/sev.png", "./escudos/val.svg", "./escudos/vil.svg",
];
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./favicon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./data/teams.json", "./escudos/manifest.json", ...ESCUDOS];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() =>
        // Si un escudo falla al precargar, se cachea el shell sin escudos y
        // los escudos entrarán en caché al verse (cache-first del fetch).
        caches
          .open(CACHE)
          .then((cache) =>
            cache.addAll(SHELL.filter((u) => !ESCUDOS.includes(u))),
          )
          .then(() => self.skipWaiting())
          .catch(() => undefined),
      ),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET") {
    return;
  }
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  // Datos externos y escudos: red primero con respaldo en caché.
  if (url.pathname.includes("/data/") || url.pathname.includes("/escudos/")) {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(CACHE).then((cache) => cache.put(peticion, copia));
          }
          return respuesta;
        })
        .catch(() => caches.match(peticion)),
    );
    return;
  }
  if (peticion.mode === "navigate") {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(CACHE).then((cache) => cache.put(peticion, copia));
          return respuesta;
        })
        .catch(() =>
          caches.match(peticion).then((r) => r || caches.match("./index.html") || caches.match("./")),
        ),
    );
    return;
  }
  evento.respondWith(
    caches.match(peticion).then(
      (enCache) =>
        enCache ||
        fetch(peticion).then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(CACHE).then((cache) => cache.put(peticion, copia));
          }
          return respuesta;
        }),
    ),
  );
});
