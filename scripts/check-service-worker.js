// Ce vine de pe telefon și ce vine din rețea, pe codul real din sw.js:
//  - fișierele cu ?v= se dau imediat din copie, iar serverul e întrebat în fundal;
//  - o versiune nouă (alt ?v=) vine din rețea, nu din copia veche;
//  - pagina vine din rețea, dar nu așteaptă la nesfârșit dacă există o copie.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const ORIGIN = 'https://app.test';
const tick = () => new Promise((resolve) => setImmediate(resolve));
const body = (text, ok = true) => ({ ok, text, clone: () => body(text, ok) });

function load({ hostname = 'app.test', copies = {}, network, caches: names = [] }) {
  const handlers = {};
  const store = new Map(Object.entries(copies).map(([url, text]) => [ORIGIN + url, body(text)]));
  const asked = [];
  let slowPage = null;
  const find = (url, ignoreSearch) => [...store].find(([key]) => (ignoreSearch ? key.split('?')[0] === url.split('?')[0] : key === url))?.[1];
  const cache = { match: async (r) => find(r.url), put: async (r, response) => { store.set(r.url, response); }, addAll: async (list) => { cache.installed = list; } };
  const context = {
    URL, Promise, clearTimeout: () => {}, setTimeout: (fn) => { slowPage = fn; return 1; },
    Request: function Request(url, init) { this.url = url; this.cache = init.cache; },
    self: { location: { origin: ORIGIN, hostname }, addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, match: async (r, o = {}) => find(r.url, o.ignoreSearch), keys: async () => [...names], delete: async (name) => names.splice(names.indexOf(name), 1).length > 0 },
    fetch: (request, init) => { asked.push(`${request.url.slice(ORIGIN.length)} ${init.cache}`); return network(request); },
  };
  vm.createContext(context);
  vm.runInContext(sw, context);
  const serve = async (url, destination, mode = 'no-cors') => {
    let answer; const waits = [];
    handlers.fetch({ request: { method: 'GET', url: ORIGIN + url, destination, mode }, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
    const response = await answer;
    await Promise.all(waits);
    await tick();
    return response?.text;
  };
  return { serve, asked, store, cache, handlers, slow: () => slowPage() };
}
const offline = () => Promise.reject(new Error('offline'));
const online = async (request) => body(`NET ${request.url.slice(ORIGIN.length)}`);

(async () => {
  // Fișier neschimbat: din copie chiar dacă rețeaua nu răspunde deloc.
  {
    const { serve } = load({ copies: { '/js/app.js?v=1': 'COPIE' }, network: offline });
    assert.equal(await serve('/js/app.js?v=1', 'script'), 'COPIE');
  }
  {
    const { serve, asked, store } = load({ copies: { '/js/app.js?v=1': 'COPIE', '/media/a.webp': 'POZA' }, network: online });
    assert.equal(await serve('/js/app.js?v=1', 'script'), 'COPIE', 'The copy is served without waiting for the network');
    assert.equal(store.get(`${ORIGIN}/js/app.js?v=1`).text, 'NET /js/app.js?v=1', 'A wrong copy repairs itself in the background');
    assert.equal(await serve('/media/a.webp', 'image'), 'POZA');
    // Versiunea nouă nu e ascunsă de cea veche; offline, cea veche rămâne ultima soluție.
    assert.equal(await serve('/js/app.js?v=2', 'script'), 'NET /js/app.js?v=2');
    assert.ok(asked.every((x) => x.endsWith(' no-cache')), 'Static files are revalidated, not downloaded again');
  }
  {
    const { serve } = load({ copies: { '/js/app.js?v=1': 'VECHE' }, network: offline });
    assert.equal(await serve('/js/app.js?v=2', 'script'), 'VECHE');
  }
  // Un 404 din timpul publicării nu înlocuiește copia bună.
  {
    const { serve, store } = load({ copies: { '/js/app.js?v=1': 'BUNA' }, network: async () => body('404', false) });
    assert.equal(await serve('/js/app.js?v=1', 'script'), 'BUNA');
    assert.equal(store.get(`${ORIGIN}/js/app.js?v=1`).text, 'BUNA');
  }
  // Pagina: rețea întâi; lentă sau fără internet, copia.
  {
    const { serve, asked } = load({ copies: { '/': 'PAGINA VECHE' }, network: online });
    assert.equal(await serve('/', 'document', 'navigate'), 'NET /');
    assert.deepEqual(asked, ['/ no-store']);
  }
  {
    const { serve } = load({ copies: { '/': 'PAGINA' }, network: offline });
    assert.equal(await serve('/', 'document', 'navigate'), 'PAGINA');
  }
  {
    let finish;
    const { serve, slow } = load({ copies: { '/': 'PAGINA' }, network: () => new Promise((resolve) => { finish = resolve; }) });
    const opening = serve('/', 'document', 'navigate');
    await tick(); slow(); await tick(); finish(body('TARZIU'));
    assert.equal(await opening, 'PAGINA', 'A slow network must not hold the page back');
  }
  {
    let finish;
    const { serve, slow } = load({ network: () => new Promise((resolve) => { finish = resolve; }) });
    const opening = serve('/', 'document', 'navigate');
    await tick(); slow(); await tick(); finish(body('PRIMA'));
    assert.equal(await opening, 'PRIMA', 'Without a copy the page keeps waiting for the network');
  }
  // Pe localhost fișierele se schimbă fără ?v= nou.
  {
    const { serve } = load({ hostname: 'localhost', copies: { '/js/app.js?v=1': 'COPIE' }, network: online });
    assert.equal(await serve('/js/app.js?v=1', 'script'), 'NET /js/app.js?v=1');
  }
  // Instalarea verifică la server fiecare fișier.
  {
    const { handlers, cache } = load({ network: online });
    const waits = [];
    handlers.install({ waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    assert.ok(cache.installed.length > 20 && cache.installed.every((r) => r.cache === 'no-cache'));
  }
  // Pe același site stau și copiile celorlalte aplicații: se șterg doar versiunile vechi proprii.
  {
    const current = sw.match(/const CACHE = "([^"]+)"/)[1];
    const others = ['talant-v3', 'workbox-precache-v2-https://app.test/germana/', 'robotel-comun'];
    const names = ['citim-impreuna-v1', ...others, current];
    const { handlers } = load({ network: online, caches: names });
    const waits = [];
    handlers.activate({ waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    assert.deepEqual(names, [...others, current]);
  }
  console.log('Service worker: cached files served at once and revalidated, new versions from the network, slow pages fall back to the copy.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
