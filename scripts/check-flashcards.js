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
assert.ok(!F.isUnlocked(99999) && F.isUnlocked(100000), 'Pragul e 100.000 de puncte');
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
})().catch((e) => { console.error(e); process.exitCode = 1; });

console.log(`Flashcards: ${F.CARDS.length} de întrebări cu câte 3 variante, ok`);
