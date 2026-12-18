// Întrebările cu 3 variante: 60 de întrebări, fiecare cu răspuns corect + 2 variante greșite distincte.
const assert = require('assert');
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const F = require('../js/flashcards.js');
assert.strictEqual(F.CARDS.length, 60, 'Trebuie 60 de întrebări (10 fișe × 6)');
assert.strictEqual(Object.keys(F.WRONG).length, 60, 'Fiecare întrebare are variantele ei greșite');
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
for (const c of F.CARDS) {
  assert.ok(c.question && c.answer && c.ref, `${c.id}: întrebare, răspuns și referință`);
  const w = F.WRONG[c.id];
  assert.ok(Array.isArray(w) && w.length === 2, `${c.id}: două variante greșite`);
  const all = [c.answer, ...w].map(norm);
  assert.strictEqual(new Set(all).size, 3, `${c.id}: cele 3 variante trebuie să fie diferite`);
  for (let i = 0; i < 20; i++) {
    const o = F.optionsFor(c);
    assert.strictEqual(o.length, 3);
    assert.strictEqual(o.filter((x) => x === c.answer).length, 1, `${c.id}: răspunsul corect apare o dată`);
  }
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
console.log('Flashcards: 60 de întrebări cu câte 3 variante, ok');
