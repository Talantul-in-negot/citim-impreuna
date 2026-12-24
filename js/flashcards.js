// Întrebări cu 3 variante de răspuns, deblocate la 50.000 de puncte.
// Întrebările nu stau în cod (vezi load() mai jos). Greșelile se înregistrează în jurnalul comun (Statistici),
// de unde le poate arăta și robotul; poziția se păstrează ca să continui de unde ai rămas.
const Flashcards = (() => {
  const MIN_POINTS = 50000; // același prag ca în supabase/20261224_01_quiz_threshold.sql

  // Întrebările nu sunt în cod: stau într-un fișier privat din Supabase Storage, pe care îl
  // primesc doar conturile cu cel puțin 50.000 de puncte. După prima descărcare rămân pe telefon (merg fără net).
  const CARDS = [];
  const CONTENT_KEY = "citim:intrebari:continut";
  const cards = () => CARDS;
  function setCards(list) { CARDS.splice(0, CARDS.length, ...list); }
  // pe serverul local se citește private/intrebari.json, ca să se poată verifica fără cont
  const who = () => (devUnlock() ? "local" : typeof Auth !== "undefined" && Auth.getUserId() || null);
  let loadedFor = null, pending = null;
  const ready = () => loadedFor !== null && loadedFor === who();
  function load() {
    const id = who();
    if (!id) return Promise.resolve(false);
    if (ready()) return Promise.resolve(true);
    if (!pending || pending.id !== id) pending = { id, done: fetchContent(id).finally(() => { pending = null; }) };
    return pending.done;
  }
  async function fetchContent(id) {
    setCards([]);
    loadedFor = null;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CONTENT_KEY)); } catch { /* nimic salvat */ }
    if (!saved || !Array.isArray(saved.cards) || !Array.isArray(saved.uids)) saved = null;
    const keep = (list, uids) => {
      try {
        if (uids.length) localStorage.setItem(CONTENT_KEY, JSON.stringify({ cards: list, uids }));
        else localStorage.removeItem(CONTENT_KEY);
      } catch { /* fără stocare: se descarcă data viitoare */ }
    };
    const use = (list) => { setCards(list); loadedFor = id; return true; };
    try {
      const token = id === "local" ? null : await Auth.getAccessToken();
      if (id !== "local" && !token) throw new Error("sesiune indisponibilă");
      const res = id === "local"
        ? await fetch("private/intrebari.json", { cache: "no-store" })
        : await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/quiz-private/intrebari.json`, {
          cache: "no-store",
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
        });
      if (res.ok) {
        const list = await res.json();
        keep(list, [...new Set([...(saved ? saved.uids : []), id])]);
        return use(list);
      }
      // Contul nu (mai) are acces: Storage răspunde 400 cu statusCode "404" în conținut.
      // Orice alt refuz (de ex. sesiune expirată, "403") e trecător: copia de pe telefon rămâne.
      if (String((await res.json()).statusCode) === "404") {
        if (saved) keep(saved.cards, saved.uids.filter((u) => u !== id));
        return false;
      }
    } catch { /* fără internet sau fără sesiune */ }
    return saved && saved.uids.includes(id) ? use(saved.cards) : false;
  }

  // Desen discret din fundalul cartonașului, ales după cuvinte-cheie din
  // întrebare și răspuns. SVG-uri proprii, mici (câțiva KB în total), fără
  // imagini de descărcat; ordinea contează: prima temă care se potrivește câștigă.
  const THEMES = [
    ["chivot", /chivot|Uza|Obed-Edom|Pere[țt]/i,
      '<rect x="10" y="24" width="44" height="26" rx="3"/><path d="M6 24h52M10 24v-6h44v6M4 34h6M54 34h6M4 42h6M54 42h6"/><path d="M22 14l10-6 10 6" />'],
    ["lupta", /r[ăa]zboi|b[ăa]t[ăa]li|b[ăa]tut|Goliat|Terebin|sabia|o[șs]tir|Sisera|Ha[țt]or/i,
      '<path d="M14 50L50 14M44 12h8v8M20 44l-6 6M50 50L14 14M12 12h8M44 44l6 6"/>'],
    ["mormant", /[îi]ngropat|mormânt|oasele|Țela|Asael/i,
      '<path d="M18 52V28a14 14 0 0 1 28 0v24zM32 22v16M26 28h12"/><path d="M8 52h48"/>'],
    ["piatra", /piatr|Eben-Ezer|semn de biruin|St[âa]lp/i,
      '<path d="M16 52l-4-18 12-14 18 4 10 12-4 16z"/><path d="M24 22l6 14 14 2"/>'],
    ["apa", /r[âa]u|p[âa]r[âa]u|Chedron|Eufrat|f[âa]nt[âa]n|Secu|Roguel|\bap[ăa]\b/i,
      '<path d="M8 24q6-8 12 0t12 0 12 0 12 0M8 36q6-8 12 0t12 0 12 0 12 0M8 48q6-8 12 0t12 0 12 0 12 0"/>'],
    ["munte", /Mun[țt]i|Ghilboa|piscuri|Bo[țt]e[țt]|Sene|Tabor/i,
      '<path d="M4 52L24 18l10 16 8-10 18 28z"/><path d="M20 26l4 6 4-4"/>'],
    ["padure", /p[ăa]dur/i,
      '<path d="M18 50V38M46 50V36M32 50V40M18 38l-10 0 10-18 10 18zM46 36l-10 0 10-18 10 18zM32 40l-8 0 8-14 8 14z"/>'],
    ["altar", /altar|Ornan|aria\b/i,
      '<path d="M12 50h40M16 50V34h32v16M24 34c0-8 8-8 4-18 8 4 12 10 8 18"/>'],
    ["coroana", /rege|[îi]mp[ăa]rat|uns\b|proclamat/i,
      '<path d="M10 46l-2-24 14 12 10-18 10 18 14-12-2 24zM10 52h44"/>'],
    ["cetate", /cetat|cet[ăa][țt]|Ierusalim|Sion|Chiriat|Iabes|Abel|Gat\b/i,
      '<path d="M8 52V22h8v6h8v-6h8v6h8v-6h8v30zM26 52V40a6 6 0 0 1 12 0v12"/>'],
  ];
  const PIN = '<path d="M32 58C20 42 14 34 14 25a18 18 0 0 1 36 0c0 9-6 17-18 33z"/><circle cx="32" cy="25" r="7"/>';

  // Varianta 1 = o iconiță după cuvinte-cheie; varianta 2 = scenă proprie pentru
  // fiecare întrebare (js/flashcard-art.js). Se poate compara din consolă:
  // Flashcards.artMode = 1.
  let artMode = 2;

  function themeFor(card) {
    if (artMode === 2 && typeof FlashcardArt !== "undefined") {
      const scene = FlashcardArt.svgFor(card.id, card.scene);
      if (scene) return scene;
    }
    const text = card.question + " " + card.answer;
    const found = THEMES.find(([, re]) => re.test(text));
    return found ? found[2] : PIN;
  }

  function drawing(svgInner) {
    const holder = el("span", "fc-art");
    holder.setAttribute("aria-hidden", "true");
    // conținut propriu, constant (nu vine din date introduse de utilizatori)
    holder.innerHTML = '<svg viewBox="-48 0 160 64" fill="none" stroke="#4a3b2a" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" preserveAspectRatio="xMidYMid slice">' + svgInner + "</svg>";
    return holder;
  }

  // Doar pentru test pe telefon: pe adrese locale (localhost, rețeaua de acasă), cu ?intrebari=1
  // în adresă, pagina se deblochează fără puncte. Pe site-ul publicat nu are niciun efect.
  function devUnlock() {
    if (typeof location === "undefined") return false;
    const local = /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);
    return local && /[?&]intrebari=1(&|$)/.test(location.search);
  }
  function isUnlocked(points) { return Number(points) >= MIN_POINTS || devUnlock(); }

  const APP = "citim-intrebari";   // jurnalul de răspunsuri din Statistici
  const SAVE_KEY = "citim:intrebari:sesiune";
  const norm = (t) => String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

  function shuffle(list, rng = Math.random) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // În ordinea din Biblie (carte, capitol, verset); la același verset rămâne ordinea din listă.
  const refKey = (c) => { const m = /^([12]) Samuel (\d+)(?::(\d+))?/.exec(c.ref || ""); return m ? m[1] * 1e6 + m[2] * 1e3 + Number(m[3] || 0) : Infinity; };
  const chronological = (list) => list.slice().sort((a, b) => refKey(a) - refKey(b));

  // Răspunsul corect + cele două variante greșite ale întrebării, în ordine amestecată.
  function optionsFor(card, rng = Math.random) {
    return shuffle([card.answer, ...card.wrong], rng);
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ---- greșelile (din jurnalul comun) ----
  // La întrebările cu variante în enunț („… a. întărite b. fără ziduri c. israelite"),
  // „a." începe un rând nou, ca să nu rămână la sfârșitul rândului de dinainte.
  function questionText(text) {
    const span = el("span", "fc-text");
    const i = text.search(/\sa\.\s*\S/);
    // spațiu fix după „a." / „b." / „c.": litera și valoarea ei nu se despart niciodată pe rânduri diferite
    if (i > 0 && /\sb\.\s*\S/.test(text.slice(i))) span.append(text.slice(0, i), document.createElement("br"), text.slice(i).trim().replace(/(^|\s)([abc])\.\s*/g, "$1$2.\u00A0"));
    else span.textContent = text;
    return span;
  }

  const stat = () => (typeof Statistici !== "undefined" && Statistici.rezumat ? Statistici : null);
  const keyOf = (c) => { const S = stat(); return S ? S.norm(S.taie(c.question)).slice(0, 80) : norm(c.question).slice(0, 80); };
  function log(card, chosen) {
    const S = stat();
    if (S) S.log(APP, { e: "Întrebări", s: card.category, ok: chosen === card.answer, q: card.question, c: card.answer, a: chosen });
  }
  // întrebările greșite și necorectate încă, cele mai recente primele
  function mistakes() {
    // cu cont: ce e greșit în baza de date și încă n-a fost nimerit niciodată
    const P = progress(), account = P && P.history();
    if (account) {
      const known = P.load(), last = new Map(account.map((x) => [x.id, x.t]));
      return cards().filter((c) => last.has(c.id) && !known.has(c.id)).sort((a, b) => last.get(b.id) - last.get(a.id));
    }
    const S = stat();
    if (!S) return [];
    const wrong = new Map(S.rezumat(APP).deReluat.filter((g) => !g.r).map((g) => [g.k, g]));
    return cards().filter((c) => wrong.has(keyOf(c))).sort((a, b) => wrong.get(keyOf(b)).t - wrong.get(keyOf(a)).t);
  }

  // ---- istoricul greșelilor: din toate timpurile, doar se adaugă ----
  // Spre deosebire de lista „de repetat” (din care o întrebare dispare când o știi), aici nu se șterge nimic:
  // o greșeală rămâne chiar dacă ai corectat-o între timp, iar o greșeală nouă se adaugă la sfârșit.
  const HIST_KEY = "citim:intrebari:istoric";
  function loadHistory() {
    return (progress() && progress().history()) || localHistory();
  }
  function localHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(HIST_KEY));
      if (Array.isArray(list)) return list.filter((x) => x && Number.isFinite(x.t) && typeof x.id === "string" && typeof x.a === "string");
    } catch { /* fără istoric salvat */ }
    return [];
  }
  function addHistory(card, chosen, now = Date.now()) {
    const list = localHistory();
    list.push({ t: now, id: card.id, a: chosen });
    try { localStorage.setItem(HIST_KEY, JSON.stringify(list)); } catch { /* fără stocare: doar în sesiune */ }
    return list;
  }
  const pad = (n) => String(n).padStart(2, "0");
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  // [{ day: "2026-12-18", items: [{t,id,a}, …] }, …], zilele cele mai noi primele, iar în zi cele mai noi primele
  function groupByDay(list) {
    const days = new Map();
    for (const x of list.slice().sort((p, q) => q.t - p.t)) {
      const k = dayKey(x.t);
      if (!days.has(k)) days.set(k, []);
      days.get(k).push(x);
    }
    return [...days].map(([day, items]) => ({ day, items }));
  }

  const progress = () => (typeof FlashcardProgress !== "undefined" ? FlashcardProgress : null);
  const party = () => (typeof FlashcardCelebrate !== "undefined" ? FlashcardCelebrate : null);

  // ---- poziția: continui de unde ai rămas ----
  // Parcursul (mode "all") și reluările (greșeli, istoric) se păstrează separat,
  // ca o reluare să nu șteargă locul la care ai rămas în parcurs.
  const REVIEW_KEY = SAVE_KEY + ":reluare";
  // fiecare cont are locul lui, ca doi copii pe același telefon să nu și-l încurce
  const owner = () => { const P = progress(), uid = P && P.userId(); return uid ? `:${uid}` : ""; };
  const keyFor = (mode) => (mode === "all" ? SAVE_KEY : REVIEW_KEY) + owner();
  function readSession(key) {
    try {
      const o = JSON.parse(localStorage.getItem(key));
      if (o && Array.isArray(o.order) && o.order.length && o.i >= 0 && o.i < o.order.length && o.order.every((id) => cards().some((c) => c.id === id)) && keyFor(o.mode) === key && (o.mode !== "all" || o.chrono)) {
        // s-au adăugat întrebări: șirul se reface, iar cele noi se arată și celor care le terminaseră
        if (o.mode === "all" && o.order.length !== cards().length) {
          const order = chronological(cards()).map((c) => c.id);
          return { ...o, order, i: order.indexOf(o.order[o.i]), again: 0 };
        }
        return o;
      }
    } catch { /* fără sesiune salvată */ }
    return null;
  }
  const loadSession = () => readSession(keyFor("history")) || readSession(keyFor("all"));
  // Întrebările la care contul a răspuns (corect sau greșit); null fără cont. `tried`: răspunsurile din
  // pagina deschisă (cu memoria telefonului plină ele nu se pot salva, iar șirul ar rămâne pe loc).
  function answeredIds(tried) {
    const P = progress(), account = P && P.history();
    if (!account) return null;
    const answered = P.load();
    for (const x of account) answered.add(x.id);
    for (const id of tried) answered.add(id);
    return answered;
  }
  // Prima întrebare din șir fără răspuns; order.length când a răspuns la toate; null fără cont.
  function accountPosition(order, tried) {
    const answered = answeredIds(tried);
    if (!answered) return null;
    const i = order.findIndex((id) => !answered.has(id));
    return i < 0 ? order.length : i;
  }
  function saveSession(o) { try { localStorage.setItem(keyFor(o.mode), JSON.stringify(o)); } catch { /* fără stocare: doar în sesiune */ } }
  function clearSession(mode) { try { localStorage.removeItem(keyFor(mode)); } catch { /* nimic */ } }

  const RETRY_AFTER = 10;
  // Desenează pagina de întrebări în `host`. Totul textContent (fără HTML).
  function render(host, opts = {}) {
    if (!ready()) { // întâi se descarcă întrebările
      const box = el("div");
      box.appendChild(el("p", "fc-counter", "Se încarcă întrebările…"));
      host.appendChild(box);
      load().then((ok) => {
        if (!box.isConnected) return;
        box.replaceChildren();
        if (ok) render(box, opts);
        else box.appendChild(el("p", "fc-counter", "Întrebările se deschid de la 50.000 de puncte. Verifică internetul și încearcă din nou."));
      });
      return;
    }
    let session = null;
    const tried = new Set();
    if (opts.mistakesOnly) {
      const list = mistakes();
      if (list.length) session = { mode: "mistakes", order: shuffle(list).map((c) => c.id), i: 0, ok: 0 };
    }
    session = session || loadSession() || newAll();
    catchUp();
    // Parcursul merge la prima întrebare fără răspuns din cont, și înapoi la cele sărite,
    // ca pe orice telefon să apară aceeași întrebare.
    function catchUp() {
      if (session.mode !== "all" || session.again) return false;
      const at = accountPosition(session.order, tried);
      if (at === null || at === session.i) return false;
      if (at === session.order.length) { session = { ...newAll(), again: 1 }; return true; } // a răspuns la toate: le reia de la început
      session.i = at;
      return true;
    }
    function advance() {
      if (session.mode === "all" && !session.again) {
        const at = accountPosition(session.order, tried);
        if (at !== null) session.i = at;
        session.retry = dueMistake();
      }
      draw();
    }
    // După fiecare RETRY_AFTER întrebări noi revine o greșeală necorectată: cea mai veche, dar nu una din ultimele date.
    function dueMistake() {
      const recent = session.recent || [];
      if (recent.length < RETRY_AFTER || session.i >= session.order.length) return null;
      const c = mistakes().filter((x) => !recent.includes(x.id)).pop();
      return c ? c.id : null;
    }
    // chrono marchează șirul nou; un șir „toate” salvat pe vremea amestecării se reia de la început
    function newAll() { return { mode: "all", chrono: 1, order: chronological(cards()).map((c) => c.id), i: 0, ok: 0 }; }

    const wrap = el("section", "card flashcards");
    const counter = el("p", "fc-counter");
    counter.setAttribute("aria-live", "polite");
    const card = el("div", "fc-face fc-front fc-card");
    const optsBox = el("div", "fc-opts");
    const feedback = el("p", "fc-feedback");
    feedback.setAttribute("aria-live", "polite");
    const next = el("button", "btn primary", "Următoarea ›");
    next.type = "button";
    const extra = el("div", "fc-extra");
    wrap.append(counter, card, optsBox, feedback, next, extra);
    host.appendChild(wrap);

    function drawExtra() {
      extra.replaceChildren();
      mapButton();
      const m = mistakes().length;
      if (m > 0 && session.mode !== "mistakes") {
        const b = el("button", "btn secondary", `De repetat (${m})`);
        b.type = "button";
        b.addEventListener("click", () => { session = { mode: "mistakes", order: shuffle(mistakes()).map((c) => c.id), i: 0, ok: 0 }; saveSession(session); draw(); });
        extra.appendChild(b);
      }
      if (loadHistory().length) {
        const h = el("button", "btn secondary", "Istoric greșeli");
        h.type = "button";
        h.addEventListener("click", showHistory);
        extra.appendChild(h);
      }
      if (session.mode !== "all") extra.appendChild(backToRun());
    }
    // din reluare înapoi în parcurs, exact la întrebarea unde ai rămas
    function backToRun() {
      const b = el("button", "btn secondary", "← Înapoi la întrebări");
      b.type = "button";
      b.addEventListener("click", () => { clearSession(session.mode); session = readSession(keyFor("all")) || newAll(); catchUp(); draw(); });
      return b;
    }

    // Istoricul greșelilor, pe zile; înlocuiește temporar conținutul paginii (fără să ștergă nimic).
    const quizNodes = [counter, card, optsBox, feedback, next, extra];
    // Reia întrebările greșite din istoric (toate, sau doar dintr-o zi). Istoricul rămâne neatins.
    function replay(items, inOrder) {
      const ids = [...new Set(items.map((x) => x.id))].filter((id) => cards().some((c) => c.id === id));
      if (!ids.length) return;
      const P = progress();
      session = { mode: "history", order: inOrder && P ? P.queue(ids) : shuffle(ids), i: 0, ok: 0, all: inOrder ? 1 : 0 };
      saveSession(session);
      wrap.replaceChildren(...quizNodes);
      draw();
    }
    function replayButton(label, items, inOrder) {
      const b = el("button", "btn primary fc-replay", label);
      b.type = "button";
      b.addEventListener("click", () => replay(items, inOrder));
      return b;
    }
    function showHistory() {
      const list = loadHistory(), days = groupByDay(list);
      const ids = new Set(list.map((x) => x.id));
      const nodes = [el("h3", "fc-hist-title", "Istoric greșeli")];
      nodes.push(el("p", "fc-counter", list.length
        ? `${list.length} ${list.length === 1 ? "greșeală" : "greșeli"} la ${ids.size} ${ids.size === 1 ? "întrebare" : "întrebări"}. Nu se șterg niciodată.`
        : "Nu ai nicio greșeală înregistrată încă."));
      if (list.length) nodes.push(replayButton(`Repetă toate întrebările greșite din istoric (${ids.size})`, list, true));
      for (const d of days) {
        const [y, m, dd] = d.day.split("-").map(Number);
        const when = new Date(y, m - 1, dd).toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        const box = el("div", "fc-day");
        box.append(el("h4", "fc-day-title", `${when} · ${d.items.length} ${d.items.length === 1 ? "greșeală" : "greșeli"}`));
        const dayIds = new Set(d.items.map((x) => x.id));
        box.append(replayButton(`Repetă întrebările din această zi (${dayIds.size})`, d.items));
        for (const x of d.items) {
          const c = cards().find((k) => k.id === x.id);
          if (!c) continue;
          const t = new Date(x.t), row = el("div", "fc-hist-row");
          row.append(el("b", "", c.question), el("span", "fc-hist-bad", `Ai ales: ${x.a}`),
            el("span", "fc-hist-ok", `Corect: ${c.answer} (${c.ref})`), el("small", "", `${pad(t.getHours())}:${pad(t.getMinutes())}`));
          box.append(row);
        }
        nodes.push(box);
      }
      const back = el("button", "btn secondary", "← Înapoi la întrebări");
      back.type = "button";
      back.addEventListener("click", () => { wrap.replaceChildren(...quizNodes); advance(); });
      nodes.push(back);
      wrap.replaceChildren(...nodes);
      wrap.scrollIntoView({ block: "start" });
    }

    // Harta: procentul total și cele 5 opriri din poveste.
    function mapButton() {
      const P = progress();
      if (!P) return;
      const s = P.summary(cards(), P.load());
      const b = el("button", "btn secondary fc-map-btn", `Harta mea · ${s.pct}%`);
      b.type = "button";
      b.addEventListener("click", showMap);
      extra.appendChild(b);
    }
    // vitrina: insignele câștigate se pot revedea; pe copia locală de test se pot vedea toate
    function shelf(pct) {
      const box = el("div", "fc-shelf");
      for (const [need, name] of progress().BADGES) {
        const earned = pct >= need;
        const b = el("button", "fc-slot" + (earned ? "" : " locked"));
        b.type = "button";
        b.disabled = !earned && !devUnlock();
        b.append(party().icon(party().BADGE[name].icon), el("span", "", name));
        b.addEventListener("click", () => party().show([{ type: "badge", name }]));
        box.appendChild(b);
      }
      return box;
    }
    function bar(label, pct, detail) {
      const box = el("div", "fc-stop" + (pct === 100 ? " done" : ""));
      const track = el("div", "fc-bar"), fill = el("div", "fc-bar-fill");
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      const title = el("b", "", label);
      if (pct === 100 && party()) title.prepend(party().icon("stone"));
      box.append(title, track, el("small", "", detail));
      return box;
    }
    function showMap() {
      const P = progress();
      const paint = () => {
        const s = P.summary(cards(), P.load()), wrong = mistakes().length;
        const nodes = [el("h3", "fc-hist-title", "Harta mea"),
          bar(s.badge ? `Insigna: ${s.badge}` : "Toate întrebările", s.pct, `Corecte: ${s.known} din ${s.total} (${s.pct}%)`),
          el("p", "fc-counter", `De repetat: ${wrong} · Fără răspuns: ${s.total - s.known - wrong}`)];
        if (s.next) nodes.push(el("p", "fc-counter", `Încă ${s.next.need} până la insigna „${s.next.name}”.`));
        if (party()) nodes.push(shelf(s.pct));
        s.stops.forEach((stop, index) => {
          const row = bar(stop.name, stop.pct, `${stop.known} din ${stop.total} (${stop.pct}%)`);
          if (party() && (stop.pct === 100 || devUnlock())) row.addEventListener("click", () => party().show([{ type: "stop", index, name: stop.name }]));
          nodes.push(row);
        });
        const back = el("button", "btn secondary", "← Înapoi la întrebări");
        back.type = "button";
        back.addEventListener("click", () => { wrap.replaceChildren(...quizNodes); advance(); });
        nodes.push(back);
        wrap.replaceChildren(...nodes);
      };
      paint();
      wrap.scrollIntoView({ block: "start" });
      // ce s-a adus din cont se arată doar dacă harta e încă pe ecran
      P.sync().then((ok) => { if (ok && wrap.querySelector(".fc-stop")) paint(); });
    }

    function finish() {
      clearSession(session.mode);
      const total = session.order.length, m = mistakes().length;
      // parcursul se poate face pe mai multe telefoane: se numără corectele din cont, nu doar cele de aici
      const P = progress(), known = session.mode === "all" && !session.again && P && P.userId() ? P.load() : new Set();
      const right = Math.max(session.ok, session.order.filter((id) => known.has(id)).length);
      const done = session.all ? "S-au terminat întrebările greșite din istoric!" : "Ai terminat!";
      card.replaceChildren(el("span", "fc-text", `${done} Corecte: ${right} din ${total}.`));
      optsBox.replaceChildren();
      feedback.textContent = session.all ? "Data viitoare începi iar cu prima." : m > 0 ? `Mai ai ${m} ${m === 1 ? "întrebare greșită" : "întrebări greșite"} de repetat.` : "Nicio greșeală rămasă. Bravo!";
      counter.textContent = session.mode === "mistakes" ? "De repetat" : session.mode === "history" ? "Istoric greșeli" : "Toate întrebările";
      next.hidden = true;
      extra.replaceChildren();
      if (session.mode === "all") {
        const again = el("button", "btn primary", "De la început");
        again.type = "button";
        again.addEventListener("click", () => { session = { ...newAll(), again: 1 }; draw(); });
        extra.appendChild(again);
      } else {
        if (session.all) extra.appendChild(replayButton("De la început", loadHistory(), true));
        extra.appendChild(backToRun());
      }
      mapButton();
      if (loadHistory().length) {
        const h = el("button", "btn secondary", "Istoric greșeli");
        h.type = "button";
        h.addEventListener("click", showHistory);
        extra.appendChild(h);
      }
      if (m > 0) {
        const b = el("button", "btn secondary", `De repetat (${m})`);
        b.type = "button";
        b.addEventListener("click", () => { session = { mode: "mistakes", order: shuffle(mistakes()).map((c) => c.id), i: 0, ok: 0 }; saveSession(session); draw(); });
        extra.appendChild(b);
      }
    }

    // A câta întrebare rezolvată e, nu locul în listă: șirul sare peste cele cu răspuns, iar numărul ar sări și el.
    function showNumber() {
      if (session.retry) { counter.textContent = "Mai încearcă o dată"; return; }
      const answered = session.mode === "all" && !session.again && answeredIds(tried);
      const n = answered ? session.order.filter((id) => answered.has(id)).length + 1 : session.i + 1;
      counter.textContent = `${session.mode === "mistakes" ? "De repetat · " : session.mode === "history" ? "Istoric greșeli · " : ""}Întrebarea ${n} din ${session.order.length}`;
    }

    function draw() {
      if (session.i >= session.order.length) { finish(); return; }
      // corectată între timp (din „De repetat” sau pe alt telefon): nu mai revine
      if (session.retry && !mistakes().some((x) => x.id === session.retry)) session.retry = null;
      const c = cards().find((x) => x.id === (session.retry || session.order[session.i]));
      const art = themeFor(c);
      card.replaceChildren(drawing(art), questionText(c.question));
      feedback.textContent = "";
      feedback.className = "fc-feedback";
      next.hidden = false;
      next.style.visibility = "hidden";   // locul butonului e rezervat, ca nimic să nu se mute
      showNumber();
      optsBox.replaceChildren(...optionsFor(c).map((text) => {
        const b = el("button", "fc-opt", text);
        b.type = "button";
        b.addEventListener("click", () => answer(c, text));
        return b;
      }));
      saveSession(session);
      drawExtra();
      // pe telefon, după „Următoarea” întrebarea trebuie să fie în ecran, nu deasupra lui
      if (wrap.getBoundingClientRect().top < 0) wrap.scrollIntoView({ block: "start" });
    }

    function answer(c, chosen) {
      const ok = chosen === c.answer;
      let won = [], earned = false;
      if (ok) {
        session.ok++;
        const P = progress();
        if (P) {
          const before = P.summary(cards(), P.load());
          earned = P.mark(c.id);
          if (party()) won = party().milestones(before, P.summary(cards(), P.load()));
        }
      }
      log(c, chosen);
      tried.add(c.id);
      if (session.mode === "history" && progress()) progress().reviewed(c.id);
      if (!ok) {
        addHistory(c, chosen);
        if (progress()) progress().miss(c.id, chosen);
      }
      for (const b of optsBox.children) {
        b.disabled = true;
        if (b.textContent === c.answer) b.classList.add("ok");
        else if (b.textContent === chosen) b.classList.add("bad");
      }
      feedback.className = "fc-feedback " + (ok ? "ok" : "bad");
      // fără referință aici: întrebările vin în ordine, iar capitolul ar trăda ce urmează (e în istoric)
      feedback.textContent = ok ? (earned ? "Corect! +5 puncte" : "Corect!") : `Greșit. Răspunsul corect: ${c.answer}`;
      for (const w of won) {
        if (w.type !== "count") continue;
        const text = party().verse(party().countVerse(w.n));
        feedback.appendChild(el("span", "fc-cheer", `${party().countText(w.n)} ${text ? `„${text}” (${party().countVerse(w.n).ref})` : ""}`));
        document.dispatchEvent(new CustomEvent("robotel:bucurie"));
      }
      if (session.retry) { session.retry = null; session.recent = []; } // parcursul rămâne pe loc
      else {
        session.i++;                     // la reintrare continui cu întrebarea următoare
        session.recent = [...(session.recent || []), c.id].slice(-RETRY_AFTER);
      }
      if (session.i < session.order.length) saveSession(session); else clearSession(session.mode);
      next.style.visibility = "visible";
      drawExtra();                       // „De repetat (N)” se actualizează pe loc
      next.focus({ preventScroll: true });
      // cardul vine după o clipă, ca să se vadă întâi răspunsul corect
      if (won.some((w) => w.type !== "count")) setTimeout(() => party().show(won, () => next.focus({ preventScroll: true })), 700);
    }
    next.addEventListener("click", advance);
    draw();
    if (opts.history) showHistory();
    if (progress()) progress().sync().then((ok) => {
      if (!ok) return;
      // abia acum se știe ce e în cont: dacă întrebarea de pe ecran n-a fost atinsă, sărim la locul contului
      const waiting = wrap.querySelector(".fc-opt:not(:disabled)");
      if (waiting && catchUp()) draw();
      else if (waiting) { showNumber(); drawExtra(); }
      else if (wrap.querySelector(".fc-map-btn")) drawExtra();
      else if (wrap.querySelector(".fc-hist-title") && opts.history) showHistory();
    });
  }

  return { MIN_POINTS, get CARDS() { return cards(); }, setCards, load, isUnlocked, devUnlock, render, themeFor, optionsFor, chronological, mistakes, loadHistory, addHistory, groupByDay, set artMode(v) { artMode = v; }, get artMode() { return artMode; } };
})();

if (typeof module !== "undefined") module.exports = Flashcards;
