// Keep these URLs in lock-step with the cache-busted URLs in index.html.
// CacheStorage matches query strings, so precaching `js/app.js` does not make
// `js/app.js?v=N` available on a fresh offline install.
const CACHE = "citim-impreuna-v223";
const ASSETS = [
  ".",
  "index.html",
  "css/style.css?v=96",
  "js/vendor/supabase.min.js?v=1",
  "js/config.js?v=44",
  "js/auth.js?v=53",
  "js/scenes.js?v=52",
  "js/verses-1samuel.js?v=49",
  "js/verses-2samuel.js?v=47",
  "js/verses.js?v=44",
  "js/verses-epistles.js?v=3",
  "js/reading-path.js?v=1",
  "js/tracker.js?v=63",
  "js/pagination.js?v=1",
  "js/flashcard-art.js?v=6",
  "js/flashcard-progress.js?v=5",
  "js/flashcard-celebrate.js?v=3",
  "js/flashcards.js?v=34",
  "js/app.js?v=126",
  "../shared/statistici.v1.js?v=20",
  "../shared/robotel.v2.js?v=31",
  "js/robotel-ajutor.js?v=14",
  "manifest.webmanifest",
  "icons/icon.svg",
  "media/bible-book.webp?v=1",
  "media/welcome-bg.jpg?v=2",
];

self.addEventListener("install", (event) => {
  // `no-cache`: copiile HTTP vechi (max-age=600 pe GitHub Pages) se verifică la
  // server, altfel ar ajunge în noul CACHE.
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(ASSETS.map((url) => new Request(url, { cache: "no-cache" })))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        // doar versiunile vechi ale acestei aplicații: pe același site stau și copiile celorlalte
        Promise.all(keys.filter((k) => k.startsWith("citim-impreuna-") && k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

// Fișierele care se schimbă doar la o publicare: se dau imediat de pe telefon.
const STATIC = ["script", "style", "image", "font"];
// Cât așteaptă pagina rețeaua, dacă telefonul are deja o copie.
const PAGE_WAIT_MS = 3000;

// Doar răspunsurile bune intră în cache. Un 404/500 servit în timpul unui
// deploy ar deveni altfel varianta folosită până la următorul CACHE nou.
async function fromNetwork(request, cacheMode) {
  const response = await fetch(request, { cache: cacheMode });
  if (response.ok) {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

async function offlineCopy(request) {
  const exact = await caches.match(request);
  if (exact) return exact;
  // După o publicare nouă, index.html poate cere js/app.js?v=N+1 pe care
  // cache-ul (încă pe ?v=N) nu-l are, iar o singură cerere eșuată lasă
  // aplicația moartă offline. Pentru scripturi și stiluri servim, ca
  // ultimă soluție, aceeași cale dintr-o versiune anterioară.
  if (/\/(js|css)\//.test(new URL(request.url).pathname)) {
    return caches.match(request, { ignoreSearch: true });
  }
  return undefined;
}

// O versiune nouă are alt ?v=, deci altă adresă: copia de pe telefon nu o
// ascunde. În fundal întrebăm serverul dacă fișierul s-a schimbat (de obicei
// răspunde 304, fără conținut), ca o copie greșită să se repare singură.
async function staticFile(event) {
  const { request } = event;
  const cached = await (await caches.open(CACHE)).match(request);
  const network = fromNetwork(request, "no-cache");
  if (!cached) return network.catch(() => offlineCopy(request));
  event.waitUntil(network.catch(() => {}));
  return cached;
}

// Pagina și restul: rețea întâi, ca actualizările să apară imediat. `no-store`
// ocolește și cache-ul HTTP al browserului, care altfel ar întoarce o pagină veche.
async function networkFirst(event) {
  const { request } = event;
  const network = fromNetwork(request, "no-store");
  if (request.mode !== "navigate") return network.catch(() => offlineCopy(request));
  event.waitUntil(network.catch(() => {}));
  let timer;
  const slow = new Promise((resolve) => { timer = setTimeout(resolve, PAGE_WAIT_MS); });
  const response = await Promise.race([network.catch(() => undefined), slow]);
  clearTimeout(timer);
  return response || (await offlineCopy(request)) || network;
}

self.addEventListener("fetch", (event) => {
  // Doar fișierele proprii (GET); apelurile către Supabase trec neatinse
  // (cache.put nu acceptă POST, iar statisticile nu trebuie servite din cache).
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.location.origin)) return;
  // Pe serverul local fișierele se schimbă fără ?v= nou.
  const local = self.location.hostname === "localhost";
  event.respondWith(STATIC.includes(request.destination) && !local ? staticFile(event) : networkFirst(event));
});
