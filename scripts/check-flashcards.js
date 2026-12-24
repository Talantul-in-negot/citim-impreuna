// Întrebările cu 3 variante: fiecare cu răspuns corect + 2 variante greșite distincte.
const assert = require('assert');
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const F = require('../js/flashcards.js');
const CARDS = require('./quiz-cards.js');
F.setCards(CARDS);
const EXTRA = CARDS.filter((c) => c.scene);
const Art = require('../js/flashcard-art.js');
assert.ok(EXTRA.length >= 400, 'Întrebările suplimentare sunt încărcate');
assert.strictEqual(new Set(F.CARDS.map((c) => c.id)).size, F.CARDS.length, 'Id-uri unice');
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
for (const c of F.CARDS) {
  assert.ok(c.question && c.answer && c.ref, `${c.id}: întrebare, răspuns și referință`);
  const w = c.wrong;
  assert.ok(Array.isArray(w) && w.length === 2, `${c.id}: două variante greșite`);
  const all = [c.answer, ...w].map(norm);
  assert.strictEqual(new Set(all).size, 3, `${c.id}: cele 3 variante trebuie să fie diferite`);
  for (let i = 0; i < 20; i++) {
    const o = F.optionsFor(c);
    assert.strictEqual(o.length, 3);
    assert.strictEqual(o.filter((x) => x === c.answer).length, 1, `${c.id}: răspunsul corect apare o dată`);
  }
}
const keys = F.CARDS.map((c) => norm(c.question).slice(0, 80));
assert.strictEqual(new Set(keys).size, keys.length, 'Cheia de greșeli (începutul enunțului) trebuie să fie unică');
for (const c of EXTRA) {
  assert.ok(Array.isArray(c.scene) && c.scene.length >= 1 && c.scene.length <= 3, `${c.id}: scenă de 1–3 forme`);
  for (const [n, x, y, sc] of c.scene) assert.ok(Art.shapes.includes(n) && [x, y, sc].every(Number.isFinite), `${c.id}: formă validă (${n})`);
  assert.ok(Art.svgFor(c.id, c.scene).length > 100, `${c.id}: desen generat`);
}
assert.ok(!F.isUnlocked(49999) && F.isUnlocked(50000), 'Pragul e 50.000 de puncte');
// Istoricul: din toate timpurile, doar se adaugă; grupat pe zile, cele noi primele.
const [c1, c2] = F.CARDS;
const t1 = new Date(2026, 11, 16, 10, 5).getTime(), t2 = new Date(2026, 11, 17, 9, 0).getTime(), t3 = new Date(2026, 11, 17, 18, 30).getTime();
F.addHistory(c1, 'x', t1); F.addHistory(c2, 'y', t2); F.addHistory(c1, 'z', t3);
let h = F.loadHistory();
assert.strictEqual(h.length, 3, 'Toate cele 3 greșeli sunt păstrate, chiar dacă prima întrebare apare de două ori');
const g = F.groupByDay(h);
assert.deepStrictEqual(g.map((d) => d.day), ['2026-12-17', '2026-12-16'], 'Zilele cele mai noi primele');
assert.deepStrictEqual(g[0].items.map((x) => x.a), ['z', 'y'], 'În zi, greșelile cele mai noi primele');
F.addHistory(c2, 'w', t3 + 1000);
assert.strictEqual(F.loadHistory().length, 4, 'O greșeală nouă se adaugă, nu înlocuiește');
store['citim:intrebari:istoric'] = '{stricat';
assert.deepStrictEqual(F.loadHistory(), [], 'Date stricate: pornim de la zero, fără eroare');
const ordered = F.chronological(F.CARDS);
assert.equal(ordered.length, F.CARDS.length);
assert.match(ordered[0].ref, /^1 Samuel 1:/, "șirul începe cu 1 Samuel 1");
assert.match(ordered[ordered.length - 1].ref, /^2 Samuel 2[34]/, "șirul se termină la finalul 2 Samuel");

// Copia de pe telefon se șterge doar când contul chiar nu are acces, nu la o sesiune neregulată.
(async () => {
  const KEY = 'citim:intrebari:continut', ME = 'cont-1';
  const path = require('path').join(__dirname, '../js/flashcards.js');
  const open = async (token, status, body) => {
    store[KEY] = JSON.stringify({ cards: CARDS.slice(0, 2), uids: [ME] });
    let asked = 0;
    Object.assign(globalThis, { SUPABASE_URL: 'http://x', SUPABASE_ANON_KEY: 'k', Auth: { getUserId: () => ME, getAccessToken: async () => token },
      fetch: async () => { asked++; return { ok: status === 200, status, json: async () => body }; } });
    delete require.cache[path];
    const ok = await require(path).load();
    return { ok, asked, kept: KEY in store };
  };
  assert.deepStrictEqual(await open(null, 400, {}), { ok: true, asked: 0, kept: true }, 'Fără sesiune: din copie');
  assert.deepStrictEqual(await open('t', 400, { statusCode: '403', message: 'jwt expired' }), { ok: true, asked: 1, kept: true }, 'Sesiune expirată: din copie');
  assert.deepStrictEqual(await open('t', 400, { statusCode: '404', message: 'Object not found' }), { ok: false, asked: 1, kept: false }, 'Fără drept: copia dispare');
  assert.deepStrictEqual(await open('t', 200, CARDS), { ok: true, asked: 1, kept: true });

  // Locul din parcurs: prima întrebare fără răspuns din cont, aceeași pe orice telefon, și înapoi la cele sărite.
  const L = require(path), order = L.chronological(L.CARDS).map((c) => c.id), last = order.length;
  const node = () => ({ children: [], dataset: {}, style: {}, classList: { add() {} }, on: {}, setAttribute() {}, focus() {}, scrollIntoView() {},
    append(...k) { this.children.push(...k); }, appendChild(k) { this.children.push(k); }, prepend() {}, replaceChildren(...k) { this.children = k; },
    addEventListener(n, fn) { this.on[n] = fn; }, getBoundingClientRect: () => ({ top: 0 }), querySelector: () => null });
  globalThis.document = { createElement: node, dispatchEvent() {} };
  let done, wrong, full;
  globalThis.FlashcardProgress = { userId: () => ME, load: () => new Set(done), history: () => wrong.map((id) => ({ t: 1, id, a: 'x' })),
    mark: (id) => { if (!full) done.push(id); return true; }, miss: (id) => { if (!full) wrong.push(id); }, summary: () => ({ pct: 0, stops: [] }), sync: async () => false };
  const SAVED = `citim:intrebari:sesiune:${ME}`;
  const start = (answered, missed, savedAt, noSpace = false, saved = null) => {
    done = answered.map((n) => order[n - 1]); wrong = missed.map((n) => order[n - 1]); full = noSpace;
    delete store[SAVED];
    if (savedAt) store[SAVED] = JSON.stringify({ mode: 'all', chrono: 1, order, i: savedAt - 1, ok: 0 });
    if (saved) store[SAVED] = JSON.stringify(saved);
    const host = node();
    L.render(host);
    const [counter, card, opts, , next, extra] = host.children[0].children;
    return { host, number: () => counter.textContent,
      at: () => { const t = card.children[1]; if (!t) return card.children[0].textContent;
        const text = t.textContent || t.children[0]; return order.indexOf(L.CARDS.find((c) => c.question.startsWith(text)).id) + 1; },
      go(right = true) { const c = L.CARDS.find((x) => x.id === order[this.at() - 1]);
        opts.children.find((b) => (b.textContent === c.answer) === right).on.click(); next.on.click(); return this.at(); },
      viaMap() { const c = L.CARDS.find((x) => x.id === order[this.at() - 1]);
        opts.children.find((b) => b.textContent === c.answer).on.click();
        extra.children.find((b) => /^Harta mea/.test(b.textContent)).on.click();
        host.children[0].children.find((b) => /Înapoi la întrebări/.test(b.textContent)).on.click(); return this.at(); } };
  };
  const range = (a, b, skip = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((n) => !skip.includes(n));
  for (const savedAt of [0, 63]) { // browser nou și telefonul rămas la 63
    const s = start(range(1, 62, [4, 10]), [63], savedAt);
    assert.strictEqual(s.at(), 4, `începe la prima sărită (loc salvat: ${savedAt})`);
    assert.strictEqual(s.number(), `Întrebarea 62 din ${last}`, 'numără întrebările rezolvate, nu locul în listă');
    assert.strictEqual(s.go(), 10, 'sare peste cele cu răspuns');
    assert.strictEqual(s.number(), `Întrebarea 63 din ${last}`, 'numărul crește cu unu');
    assert.strictEqual(s.go(false), 64, 'și răspunsul greșit contează ca răspuns');
    assert.strictEqual(s.go(), 65);
    assert.strictEqual(s.number(), `Întrebarea 65 din ${last}`, 'fără sărite, numărul e și locul');
  }
  assert.strictEqual(start(range(1, 62, [4, 10]), [63], 0).viaMap(), 10, 'și la întoarcerea din hartă sare peste cele cu răspuns');
  // Greșelile revin: câte una după 10 întrebări noi, cea mai veche, fără să mute parcursul.
  const r = start(range(1, 3), [2, 3], 0); done = [order[0]];
  for (let n = 4; n < 13; n++) assert.strictEqual(r.go(), n + 1);
  assert.strictEqual(r.go(), 3, 'după 10 noi revine o greșeală');
  assert.strictEqual(r.number(), 'Mai încearcă o dată');
  assert.strictEqual(r.go(), 14, 'apoi parcursul continuă de unde a rămas');
  assert.strictEqual(r.number(), `Întrebarea 14 din ${last}`);
  for (let n = 14; n < 23; n++) assert.strictEqual(r.go(), n + 1);
  assert.strictEqual(r.go(), 2, 'următoarea greșeală, după încă 10');
  const fresh = start(range(1, 3), [], 0);
  for (let n = 4; n < 13; n++) fresh.go();
  assert.strictEqual(fresh.go(false), 14, 'o greșeală de acum nu revine imediat');
  for (let n = 14; n < 23; n++) assert.strictEqual(fresh.go(), n + 1);
  assert.strictEqual(fresh.go(), 13, 'revine după alte 10');
  const noSpace = start([1], [], 0, true);
  assert.deepStrictEqual([noSpace.at(), noSpace.go(), noSpace.go()], [2, 3, 4], 'cu memoria plină nu rămâne pe loc');
  assert.match(String(start(range(1, last, [4]), [], 0).go()), /^Ai terminat!/, 'după ultima rămasă se termină');
  assert.strictEqual(start(range(1, last, [4, 5]), [5], 0).go(), `Ai terminat! Corecte: ${last - 1} din ${last}.`, 'finalul numără corectele din cont, nu doar cele de pe acest telefon');
  assert.strictEqual(start(range(1, last), [], 63).at(), 1, 'cu toate rezolvate, reluarea începe cu prima');
  const again = start(range(1, last), [], 0);
  assert.deepStrictEqual([again.at(), again.go()], [1, 2], 'cu toate rezolvate se reiau pe rând');
  const finished = { mode: 'all', chrono: 1, order: order.filter((_, i) => i !== 3), i: 20, ok: 0, again: 1 };
  assert.strictEqual(start(range(1, last, [4]), [], 0, false, finished).at(), 4, 'o întrebare nouă apare și celui care le terminase');
})().catch((e) => { console.error(e); process.exitCode = 1; });

console.log(`Flashcards: ${F.CARDS.length} de întrebări cu câte 3 variante, ok`);
