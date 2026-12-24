// Robotelul: „1 Samuel 17:4” și scrierile obișnuite duc la versetul cerut; o carte care nu e
// în aplicație („Ioan 3:16”) primește un răspuns cinstit, nu un verset la întâmplare.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const text = (n) => (n == null ? '' : typeof n === 'string' ? n : n.kids.map(text).join(''));
let cfg = null;
const R = { norm, init(c) { cfg = c; }, titlu() {}, ask() {}, implicit: () => 'altceva', h: (tag, attrs, ...kids) => ({ kids: kids.flat() }) };
const c = { Robotel: R, document: { createElement: () => ({}), getElementById: () => null, head: { append() {} } } };
c.window = c;
vm.createContext(c);
vm.runInContext(['verses-1samuel.js', 'verses-2samuel.js', 'verses-epistles.js', 'robotel-ajutor.js'].map(read).join('\n'), c);
const spune = (q) => { const r = cfg.raspunde(q, R); return r === 'altceva' ? r : r.noduri.map(text).join(' '); };

const goliat = /^1 Samuel 17:4.*Goliat/;
for (const q of ['1 Samuel 17:4', 'întâi Samuel 17 cu 4', '1Sam 17:4', 'ce scrie în 1 Samuel capitolul 17 versetul 4?', 'I Samuel 17,4']) assert.match(spune(q), goliat, q);
assert.match(spune('1 Samuel 17'), /^1 Samuel 171 /);
assert.match(spune('Filipeni 4:6-7'), /^Filipeni 4:6–76 .*7 Și pacea/);
assert.match(spune('Iuda 3'), /^Iuda 1:3/);
assert.match(spune('Samuel 17'), /Pe care o cauți\?1 Samuel 172 Samuel 17/);
assert.match(spune('Galateni 9'), /capitolele 1–6/);
assert.match(spune('Galateni 5:99'), /versetele 1–26/);
for (const [q, nume] of [['Ioan 3:16', 'Ioan 3:16'], ['Unde găsesc Psalmul 23?', 'Psalmul 23'], ['1 Ioan 4:8', '1 Ioan 4:8'], ['Evanghelia după Matei 5', 'Matei 5'], ['1 Corinteni 13', '1 Corinteni 13']]) {
  assert.ok(spune(q).startsWith(nume + ' nu e în aplicație.'), q + ' → ' + spune(q));
  assert.match(spune(q), /1 Samuel, 2 Samuel, .*Galateni/);
}
for (const q of ['iubire', 'Ioan', 'cum primesc 10 puncte?', 'streak de 7 zile', 'am 3 greșeli']) assert.equal(spune(q), 'altceva', q);
// „Întreabă AI-ul” nu apare la întrebările despre Biblie: la probă a completat versete și a inventat întâmplări.
for (const q of ['Ioan 3:16', 'cine a fost regele saul?', 'De ce a mințit David la Nob?', 'cine e tatăl lui ionatan', 'calul lui Goliat', 'Este adevărat că Dumnezeu există?', 'completează Domnul este Păstorul meu', 'cine a fost Moise', 'unde e Betleem', 'ce este păcatul']) assert.equal(cfg.faraAI(q), true, q);
for (const q of ['De ce zboară avioanele?', 'Care e capitala Franței?', 'cât trăiește o broască țestoasă', 'ce mănâncă ursul panda', 'cum se formează ploaia']) assert.equal(cfg.faraAI(q), false, q);
console.log('Referințele robotelului: OK');
