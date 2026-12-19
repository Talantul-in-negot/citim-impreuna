// Harta întrebărilor: cât știe fiecare cont, pe 5 opriri din poveste. Separat de punctajul din citit.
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
    savePending(uid, pending(uid).filter((m) => !sent.has(m.question_id + m.answered_at)));
  }
  function miss(id, chosen, now = Date.now()) {
    const uid = userId();
    if (!uid) return;
    savePending(uid, [...pending(uid), { question_id: id, chosen, answered_at: new Date(now).toISOString() }]);
    flushMistakes(uid).catch(() => { /* le trimite sync() */ });
  }

  // Aduce ce e în cont și trimite ce lipsește de acolo (ex. răspunsuri date fără internet).
  // Orice eșec lasă progresul local neatins; se reîncearcă la următoarea deschidere.
  async function sync() {
    const uid = userId();
    if (!uid) return false;
    flushMistakes(uid).catch(() => { /* la următoarea deschidere */ });
    try {
      const rows = await (await call("quiz_progress?select=question_id&limit=5000")).json();
      if (userId() !== uid) return false;
      const remote = new Set(rows.map((r) => r.question_id));
      const local = load(uid);
      const missing = [...local].filter((id) => !remote.has(id));
      if (missing.length) await send(uid, missing);
      save(uid, new Set([...local, ...remote, ...load(uid)]));
      return true;
    } catch { return false; }
  }

  function mark(id) {
    const uid = userId();
    const set = load(uid);
    if (set.has(id)) return;
    set.add(id);
    save(uid, set);
    if (uid) send(uid, [id]).catch(() => { /* îl trimite sync() */ });
  }

  return { STOPS, BADGES, stopOf, summary, load, mark, miss, sync };
})();

if (typeof module !== "undefined") module.exports = FlashcardProgress;
