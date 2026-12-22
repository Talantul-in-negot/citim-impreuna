// Harta întrebărilor: cât știe fiecare cont, pe 5 opriri din poveste.
// Serverul dă 5 puncte pentru fiecare întrebare nimerită, o singură dată.
// O întrebare se numără la primul răspuns corect. Se ține pe telefon (pe cont) și în Supabase.
const FlashcardProgress = (() => {
  const STOPS = [
    { name: "Samuel", book: 1, from: 1, to: 7 },
    { name: "Saul devine împărat", book: 1, from: 8, to: 15 },
    { name: "David și Saul", book: 1, from: 16, to: 31 },
    { name: "David împărat", book: 2, from: 1, to: 10 },
    { name: "Încercările lui David", book: 2, from: 11, to: 24 },
  ];
  const BADGES = [[10, "Păstor"], [25, "Scutier"], [50, "Străjer"], [75, "Viteaz"], [100, "Înțelept"]];
  const TIMEOUT_MS = 15000;

  function stopOf(ref) {
    const m = /^([12]) Samuel (\d+)/.exec(ref || "");
    return m ? STOPS.findIndex((s) => s.book === +m[1] && +m[2] >= s.from && +m[2] <= s.to) : -1;
  }
  // procentul se rotunjește în jos: 100% înseamnă chiar toate
  const percent = (known, total) => (total ? Math.floor((known * 100) / total) : 0);
  function summary(cards, known) {
    const stops = STOPS.map((s) => ({ name: s.name, known: 0, total: 0 }));
    let done = 0;
    for (const c of cards) {
      const has = known.has(c.id);
      if (has) done++;
      const stop = stops[stopOf(c.ref)];
      if (stop) { stop.total++; if (has) stop.known++; }
    }
    const pct = percent(done, cards.length);
    const badge = BADGES.filter((b) => pct >= b[0]).pop();
    const next = BADGES.find((b) => pct < b[0]);
    return {
      known: done, total: cards.length, pct,
      badge: badge ? badge[1] : "",
      next: next ? { name: next[1], need: Math.ceil((next[0] * cards.length) / 100) - done } : null,
      stops: stops.map((s) => ({ ...s, pct: percent(s.known, s.total) })),
    };
  }

  const userId = () => (typeof Auth !== "undefined" && Auth.getUserId ? Auth.getUserId() : null);
  const keyFor = (uid) => `citim:intrebari:stiute:${uid || "fara-cont"}`;
  function load(uid = userId()) {
    try {
      const list = JSON.parse(localStorage.getItem(keyFor(uid)));
      if (Array.isArray(list)) return new Set(list.filter((x) => typeof x === "string"));
    } catch { /* nimic salvat */ }
    return new Set();
  }
  function save(uid, set) {
    try { localStorage.setItem(keyFor(uid), JSON.stringify([...set])); } catch { /* fără stocare */ }
  }

  async function call(path, options) {
    const token = await Auth.getAccessToken();
    if (!token) throw new Error("fără sesiune");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        ...options,
        signal: controller.signal,
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, ...((options || {}).headers || {}) },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res;
    } finally { clearTimeout(timer); }
  }
  const send = (uid, ids) => call("quiz_progress?on_conflict=user_id,question_id", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify(ids.map((question_id) => ({ user_id: uid, question_id }))),
  }).then(() => { // punctele le-a adăugat serverul: app.js cere scorul nou
    if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("citim:intrebari-trimise"));
  });

  // Greșelile netrimise încă, pe cont; rândul iese din listă abia după ce a ajuns în cont.
  // Fără cont nu se păstrează nimic aici: pe un telefon comun n-am ști ale cui sunt.
  const missKey = (uid) => `citim:intrebari:netrimise:${uid}`;
  function pending(uid) {
    try {
      const list = JSON.parse(localStorage.getItem(missKey(uid)));
      if (Array.isArray(list)) return list;
    } catch { /* nimic salvat */ }
    return [];
  }
  function savePending(uid, list) {
    try { localStorage.setItem(missKey(uid), JSON.stringify(list)); } catch { /* fără stocare */ }
  }
  async function flushMistakes(uid) {
    const list = pending(uid);
    if (!list.length) return;
    await call("quiz_mistakes?on_conflict=user_id,question_id,answered_at", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(list.map((m) => ({ user_id: uid, ...m }))),
    });
    const sent = new Set(list.map((m) => m.question_id + m.answered_at));
    try { localStorage.setItem(histKey(uid), JSON.stringify([...cached(uid), ...list])); } catch { /* fără stocare */ }
    savePending(uid, pending(uid).filter((m) => !sent.has(m.question_id + m.answered_at)));
  }
  // Istoricul unui cont vine din baza de date; aici e doar o copie, ca să se vadă și fără internet.
  const histKey = (uid) => `citim:intrebari:greseli:${uid}`;
  function cached(uid) {
    try {
      const list = JSON.parse(localStorage.getItem(histKey(uid)));
      if (Array.isArray(list)) return list;
    } catch { /* nimic salvat */ }
    return [];
  }
  const rowKey = (m) => `${m.question_id}|${new Date(m.answered_at).getTime()}`;
  // null fără cont; altfel greșelile contului, cele mai vechi primele: {t, id, a}
  function history(uid = userId()) {
    if (!uid) return null;
    const rows = new Map([...cached(uid), ...pending(uid)].map((m) => [rowKey(m), m]));
    // rândul pus de mână dispare din vedere când există răspunsul adevărat
    const real = new Set([...rows.values()].filter((m) => m.chosen !== UNKNOWN).map((m) => m.question_id));
    return [...rows.values()]
      .filter((m) => m.chosen !== UNKNOWN || !real.has(m.question_id))
      .map((m) => ({ t: new Date(m.answered_at).getTime(), id: m.question_id, a: m.chosen }))
      .sort((a, b) => a.t - b.t);
  }
  async function fetchRows(table, select) {
    const all = [];
    for (;;) {
      const page = await (await call(`${table}?select=${select}&order=answered_at,question_id&limit=1000&offset=${all.length}`)).json();
      all.push(...page);
      if (page.length < 1000) return all;
    }
  }
  // Unde în cont răspunsul e trecut de mână ca necunoscut, îl luăm de pe telefonul pe care s-a
  // răspuns: aceeași întrebare, cu cel mult un sfert de oră diferență (nu istoricul altcuiva).
  const UNKNOWN = "necunoscut (trecut manual)";
  function recovered(remote) {
    const gaps = remote.filter((m) => m.chosen === UNKNOWN
      && !remote.some((r) => r.question_id === m.question_id && r.chosen !== UNKNOWN));
    if (!gaps.length) return [];
    let list = [];
    try { list = JSON.parse(localStorage.getItem("citim:intrebari:istoric")) || []; } catch { return []; }
    return list
      .filter((x) => x && typeof x.a === "string" && x.a && x.a.length <= 300 && gaps.some((m) =>
        m.question_id === x.id && Math.abs(new Date(m.answered_at).getTime() - x.t) <= 15 * 60000))
      .map((x) => ({ question_id: x.id, chosen: x.a, answered_at: new Date(x.t).toISOString() }));
  }
  async function syncMistakes(uid) {
    await flushMistakes(uid);
    const before = new Set(cached(uid).map(rowKey));
    const remote = await fetchRows("quiz_mistakes", "question_id,chosen,answered_at");
    if (userId() !== uid) return;
    // ce s-a trimis cât timp se aducea istoricul rămâne în copie
    const meanwhile = cached(uid).filter((m) => !before.has(rowKey(m)));
    try { localStorage.setItem(histKey(uid), JSON.stringify([...remote, ...meanwhile])); } catch { /* fără stocare */ }
    const found = recovered(remote);
    if (found.length) savePending(uid, [...pending(uid), ...found]);
    await flushMistakes(uid);
  }
  function miss(id, chosen, now = Date.now()) {
    const uid = userId();
    if (!uid) return;
    savePending(uid, [...pending(uid), { question_id: id, chosen, answered_at: new Date(now).toISOString() }]);
    flushMistakes(uid).catch(() => { /* le trimite sync() */ });
  }

  // Repetarea din istoric: la ce s-a răspuns, ca data viitoare să continue de unde a rămas.
  const reviewKey = (uid) => `citim:intrebari:repetari:${uid}`;
  function reviews(uid) {
    try {
      const list = JSON.parse(localStorage.getItem(reviewKey(uid)));
      if (Array.isArray(list)) return list;
    } catch { /* nimic salvat */ }
    return [];
  }
  function saveReviews(uid, list) {
    try { localStorage.setItem(reviewKey(uid), JSON.stringify(list)); } catch { /* fără stocare */ }
  }
  async function flushReviews(uid) {
    const list = reviews(uid).filter((r) => !r.sent);
    if (!list.length) return;
    await call("quiz_reviews?on_conflict=user_id,question_id,answered_at", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(list.map((r) => ({ user_id: uid, question_id: r.question_id, answered_at: r.answered_at }))),
    });
    const sent = new Set(list.map(rowKey));
    saveReviews(uid, reviews(uid).map((r) => (sent.has(rowKey(r)) ? { ...r, sent: true } : r)));
  }
  async function syncReviews(uid) {
    await flushReviews(uid);
    const remote = await fetchRows("quiz_reviews", "question_id,answered_at");
    if (userId() !== uid) return;
    const known = new Set(remote.map(rowKey));
    saveReviews(uid, [...remote.map((r) => ({ ...r, sent: true })), ...reviews(uid).filter((r) => !known.has(rowKey(r)))]);
  }
  function reviewed(id, now = Date.now()) {
    const uid = userId();
    if (!uid) return;
    saveReviews(uid, [...reviews(uid), { question_id: id, answered_at: new Date(now).toISOString() }]);
    flushReviews(uid).catch(() => { /* le trimite sync() */ });
  }
  // Turul de repetare: doar cele repetate de mai puține ori decât restul (deci încă nefăcute în tur),
  // în ordinea în care au fost greșite; când toate sunt la egalitate, începe un tur nou cu toate.
  function queue(ids) {
    const uid = userId(), times = new Map(), first = new Map();
    for (const x of history(uid) || []) if (!first.has(x.id)) first.set(x.id, x.t);
    for (const r of uid ? reviews(uid) : []) times.set(r.question_id, (times.get(r.question_id) || 0) + 1);
    const most = Math.max(0, ...ids.map((id) => times.get(id) || 0));
    const rest = ids.filter((id) => (times.get(id) || 0) < most);
    return (rest.length ? rest : [...ids]).sort((a, b) => (first.get(a) || 0) - (first.get(b) || 0));
  }

  // Aduce ce e în cont și trimite ce lipsește de acolo (ex. răspunsuri date fără internet).
  // Orice eșec lasă progresul local neatins; se reîncearcă la următoarea deschidere.
  async function sync() {
    const uid = userId();
    if (!uid) return false;
    const mistakesDone = Promise.all([syncMistakes, syncReviews].map((f) => f(uid).catch(() => { /* la următoarea deschidere */ })));
    try {
      const rows = await (await call("quiz_progress?select=question_id&limit=5000")).json();
      if (userId() !== uid) return false;
      const remote = new Set(rows.map((r) => r.question_id));
      const local = load(uid);
      const missing = [...local].filter((id) => !remote.has(id));
      if (missing.length) await send(uid, missing);
      save(uid, new Set([...local, ...remote, ...load(uid)]));
      await mistakesDone;
      return true;
    } catch { return false; }
  }

  // true când răspunsul aduce puncte: prima dată, într-un cont
  function mark(id) {
    const uid = userId();
    const set = load(uid);
    if (set.has(id)) return false;
    set.add(id);
    save(uid, set);
    if (uid) send(uid, [id]).catch(() => { /* îl trimite sync() */ });
    return !!uid;
  }

  return { STOPS, BADGES, stopOf, summary, load, mark, miss, history, userId, reviewed, queue, sync };
})();

if (typeof module !== "undefined") module.exports = FlashcardProgress;
