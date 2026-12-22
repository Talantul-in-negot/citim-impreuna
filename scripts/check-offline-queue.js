// Rulează js/tracker.js real, cu serverul simulat, pe scenariile de recuperare a
// cozii offline: refuzuri definitive (evenimente învechite) trebuie să ajungă în
// carantină fără să blocheze restul cozii, iar orice eroare temporară trebuie să
// păstreze coada intactă și în ordine. Plus regula de salvare a primei categorii.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'tracker.js'), 'utf8');
const USER = 'user-1';
let currentUser = USER;

function load(server, { storage = new Map(), navigator = {} } = {}) {
  const calls = [];
  let uuid = 0;
  const context = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon',
    Auth: { getUserId: () => currentUser, getAccessToken: async () => 'token' },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    navigator,
    crypto: { randomUUID: () => `id-${++uuid}` },
    window: { addEventListener: () => {} },
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    console,
    fetch: async (url, init = {}) => {
      const body = init.body ? JSON.parse(init.body) : null;
      calls.push({ url, body });
      return server(url, body);
    },
  };
  vm.createContext(context);
  vm.runInContext(`${source}\nthis.Tracker = Tracker;`, context);
  return { Tracker: context.Tracker, storage, calls };
}

const response = (status, body = null) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});
const stale = (detail) => response(400, { code: 'P0001', message: 'refresh reading progress', details: detail });
const queueRefs = (storage) => JSON.parse(storage.get('ci_pending_events') || '[]').map((e) => e.verse_ref);
const rejected = (storage) => JSON.parse(storage.get('ci_rejected_events') || '[]');

function seed(Tracker, refs) {
  for (const verse_ref of refs) Tracker.log({ verse_ref, chosen: 'x', cycle: 0 });
}

async function main() {
  // 1) Un eveniment învechit în mijlocul lotului: lotul pică atomic, apoi
  //    câte unul — valizii intră, cel învechit merge în carantină.
  {
    const { Tracker, storage, calls } = load((url, body) => {
      if (!url.includes('/rest/v1/events')) return response(404);
      if (body.length > 1) return stale('STALE_READING_PAGE');
      return body[0].verse_ref === 'B' ? stale('STALE_READING_REVISION') : response(201);
    });
    seed(Tracker, ['A', 'B', 'C']);
    assert.equal(await Tracker.flush(), true);
    assert.deepEqual(queueRefs(storage), [], 'Valid answers after a stale one must still be sent');
    assert.deepEqual(rejected(storage).map((e) => [e.verse_ref, e._ci_rejected_reason]), [['B', 'STALE_READING_REVISION']]);
    assert.deepEqual(calls.filter((c) => c.body?.length === 1).map((c) => c.body[0].verse_ref), ['A', 'B', 'C'],
      'Per-event fallback must keep the original order');
    assert.equal(Tracker.hasPendingEvents(), false);
    assert.equal(Tracker.takeUnseenRejections(), 1);
    assert.equal(Tracker.takeUnseenRejections(), 0, 'A rejection is reported once');
    assert.equal(rejected(storage).length, 1, 'Rejected answers are kept for review, not deleted');
  }

  // 2) Erori temporare: coada rămâne intactă și nimic nu ajunge în carantină.
  for (const [label, reply] of [
    ['server down', response(503)],
    ['expired session', response(401, { message: 'JWT expired' })],
    ['rate limit', response(429)],
    ['no category yet', response(400, { code: 'P0001', message: 'Choose a reading category before continuing' })],
    ['unknown error', response(400, { code: 'XX000', message: 'boom' })],
    ['unknown verse (server not updated yet)', response(400, { code: 'P0001', message: 'Unknown verse reference' })],
  ]) {
    const { Tracker, storage } = load(() => reply);
    seed(Tracker, ['A', 'B']);
    await Tracker.flush();
    assert.deepEqual(queueRefs(storage), ['A', 'B'], `${label}: queue must be preserved`);
    assert.equal(rejected(storage).length, 0, `${label}: nothing may be quarantined`);
    assert.equal(Tracker.hasPendingEvents(), true);
  }

  // 3) Eșec temporar în timpul trimiterii câte unul: ne oprim, ordinea rămâne.
  {
    const { Tracker, storage } = load((url, body) => {
      if (body.length > 1) return stale('STALE_READING_CYCLE');
      if (body[0].verse_ref === 'A') return response(201);
      if (body[0].verse_ref === 'B') throw new Error('offline');
      return response(201);
    });
    seed(Tracker, ['A', 'B', 'C']);
    await Tracker.flush();
    assert.deepEqual(queueRefs(storage), ['B', 'C'], 'Stop at the first transient failure, keep order');
    assert.equal(rejected(storage).length, 0);
  }

  // 4) Prima categorie se salvează chiar dacă există răspunsuri în așteptare
  //    (serverul le refuză până există o categorie); schimbările ulterioare nu.
  {
    const { Tracker, calls } = load((url, body) => {
      if (url.includes('set_reading_category')) return response(200, { category_id: body.p_category_id, epistle_revision: 0 });
      return response(400, { code: 'P0001', message: 'Choose a reading category before continuing' });
    });
    seed(Tracker, ['A']);
    await new Promise((r) => setImmediate(r)); // lasă trimiterea pornită de log() să se termine
    const before = calls.length;
    const profile = await Tracker.saveCategory('grades_4_5', { initial: true });
    assert.equal(profile.category_id, 'grades_4_5');
    assert.equal(Tracker.hasPendingEvents(), true, 'The pending answer is still queued');
    assert.deepEqual(calls.slice(before).map((c) => c.url.split('/').pop()), ['set_reading_category'],
      'Initial save must not try to flush the queue first');
    await assert.rejects(Tracker.saveCategory('grades_6_7'), /sincronizarea/, 'A change requires an empty queue');
  }

  // 5) Plafonul cozii e per cont: răspunsurile netrimise ale lui A nu se pierd
  //    când B adună multe offline, iar fiecare cont își păstrează ultimele 500.
  {
    const { Tracker, storage } = load(() => response(503));
    currentUser = 'user-a';
    seed(Tracker, Array.from({ length: 80 }, (_, i) => `A${i}`));
    currentUser = 'user-b';
    seed(Tracker, Array.from({ length: 600 }, (_, i) => `B${i}`));
    currentUser = USER;
    const queue = JSON.parse(storage.get('ci_pending_events'));
    const count = (owner) => queue.filter((e) => e._ci_owner_id === owner).length;
    assert.equal(count('user-a'), 80, 'Account A must keep all its unsent answers');
    assert.equal(count('user-b'), 500, 'Account B is capped at its own 500');
    assert.equal(queue.find((e) => e._ci_owner_id === 'user-b').verse_ref, 'B100', 'B keeps the newest answers');
  }

  // 6) Serverul ignoră fără eroare versete deja rezolvate: aplicația află din
  //    rândurile întoarse că dispozitivul e în urmă.
  for (const [label, server, expected] of [
    ['all saved', (_, body) => response(201, body.map((e) => ({ client_event_id: e.client_event_id }))), false],
    ['one ignored', (_, body) => response(201, body.slice(1).map((e) => ({ client_event_id: e.client_event_id }))), true],
    ['all ignored', () => response(201, []), true],
    ['unreadable body', () => ({ ok: true, status: 201, json: async () => { throw new Error('cut'); } }), false],
    ['stale page', () => stale('STALE_READING_PAGE'), true],
  ]) {
    const { Tracker, storage, calls } = load(server);
    seed(Tracker, ['R1', 'R2']);
    await Tracker.flush();
    assert.deepEqual(queueRefs(storage), [], `${label}: the queue must be emptied`);
    assert.equal(Tracker.needsResync(), expected, label);
    assert.match(calls[0].url, /select=client_event_id/);
    currentUser = 'user-b';
    assert.equal(Tracker.needsResync(), false, 'Another account must not inherit the request');
    currentUser = USER;
    Tracker.resyncDone();
    assert.equal(Tracker.needsResync(), false);
  }

  // 7) Aplicația se închide cât timp altă pagină se trimite: răspunsul nou e deja pe
  //    telefon și pleacă, o singură dată, la următoarea deschidere.
  for (const webLocks of [true, false]) {
    let chain = Promise.resolve();
    const locks = { request: (_, run) => { const p = chain.then(run); chain = p.catch(() => {}); return p; } };
    const hanging = load(() => new Promise(() => {}), { navigator: webLocks ? { locks } : {} });
    seed(hanging.Tracker, ['P1']);
    hanging.Tracker.flush();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(hanging.calls.length, 1, 'The first page is being sent');
    seed(hanging.Tracker, ['P2']);
    hanging.storage.delete('ci_pending_events_lock'); // lacătul expiră după închidere
    const sent = [];
    const reopened = load((_, body) => {
      sent.push(...body.map((e) => e.verse_ref));
      return response(201, body.map((e) => ({ client_event_id: e.client_event_id })));
    }, { storage: hanging.storage });
    assert.equal(reopened.Tracker.hasPendingEvents(), true);
    await reopened.Tracker.flush();
    assert.deepEqual(sent, ['P1', 'P2'], 'An answer given during an upload must survive closing the app');
    assert.equal(reopened.Tracker.hasPendingEvents(), false);
    assert.equal(reopened.Tracker.sends(), 1);
  }

  // 8) Memoria telefonului e plină: răspunsul pleacă direct din buffer, o singură dată;
  //    fără internet așteaptă acolo.
  {
    let online = false;
    const sent = [];
    const { Tracker, storage } = load((_, body) => {
      if (!online) return response(503);
      sent.push(...body.map((e) => e.verse_ref));
      return response(201, body.map((e) => ({ client_event_id: e.client_event_id })));
    });
    const set = storage.set.bind(storage);
    storage.set = () => { throw new Error('QuotaExceededError'); };
    seed(Tracker, ['F1', 'F2']);
    await Tracker.flush();
    assert.equal(Tracker.hasPendingEvents(), true, 'A full phone must not drop the answer');
    online = true;
    await Tracker.flush();
    assert.deepEqual(sent, ['F1', 'F2'], 'A full phone must still send the answers');
    assert.equal(Tracker.hasPendingEvents(), false);
    storage.set = set;
    await Tracker.flush();
    assert.deepEqual(sent, ['F1', 'F2'], 'Nothing is sent twice after space is freed');
    assert.equal(Tracker.needsResync(), false);
  }

  // 9) Copia bufferului a încăput, coada nu: după redeschidere răspunsurile tot pleacă.
  {
    const storage = new Map([['ci_unsaved_events', JSON.stringify([{ verse_ref: 'U1', _ci_event_id: 'u1', _ci_owner_id: USER }])]]);
    const set = storage.set.bind(storage);
    storage.set = (k, v) => { if (k === 'ci_pending_events') throw new Error('QuotaExceededError'); return set(k, v); };
    const { Tracker, calls } = load((_, body) => response(201, body.map((e) => ({ client_event_id: e.client_event_id }))), { storage });
    await Tracker.flush();
    assert.deepEqual(calls.map((c) => c.body.map((e) => e.verse_ref)), [['U1']]);
    assert.equal(Tracker.hasPendingEvents(), false);
  }

  // 10) Refuz definitiv cu memoria plină: nu blochează răspunsurile de după el.
  {
    const { Tracker, storage, calls } = load((_, body) => (body.some((e) => e.verse_ref === 'X') ? stale('STALE_READING_PAGE') : response(201)));
    storage.set = () => { throw new Error('QuotaExceededError'); };
    seed(Tracker, ['X', 'Y']);
    await Tracker.flush();
    assert.equal(calls.at(-1).body[0].verse_ref, 'Y');
    assert.equal(Tracker.hasPendingEvents(), false);
    assert.equal(Tracker.needsResync(), true);
  }

  console.log('Offline queue: stale answers quarantined without blocking, transient errors preserved, first category saves with a pending queue.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
