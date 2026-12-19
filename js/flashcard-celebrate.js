// Celebrările hărții: la insignă nouă și la oprire completă un card cu emblemă, animație și verset;
// la fiecare 25 de întrebări știute doar un mesaj scurt. Versetele se iau din textul aplicației.
// Animațiile mișcă doar transform și opacity, rulează o singură dată și se șterg după aceea.
const FlashcardCelebrate = (() => {
  const EVERY = 25;
  // verset: de unde începe și unde se termină fragmentul (lipsă = de la început / până la capăt)
  const BADGE = {
    "Păstor": { icon: "sheep", move: "walk", sparks: 26, ref: "1 Samuel 16:7", from: "omul se uită" },
    "Scutier": { icon: "shield", move: "drop", sparks: 30, ref: "1 Samuel 16:18", from: "Domnul este cu el" },
    "Străjer": { icon: "castle", move: "rise", sparks: 34, ref: "2 Samuel 22:31", from: "El este un scut" },
    "Viteaz": { icon: "warrior", move: "swing", sparks: 40, ref: "1 Samuel 17:47", from: "Căci biruința", to: "a Domnului" },
    "Înțelept": { icon: "crown", move: "drop", sparks: 60, ref: "2 Samuel 22:50" },
  };
  const STOP = [ // în ordinea opririlor din FlashcardProgress
    { ref: "1 Samuel 3:10", from: "Vorbește" },
    { ref: "1 Samuel 12:24" },
    { ref: "1 Samuel 30:6", from: "Dar David" },
    { ref: "2 Samuel 7:22", to: "Dumnezeule" },
    { ref: "2 Samuel 22:33" },
  ];
  // mesajul de la fiecare 25: un verset nou de fiecare dată, formulările alternează
  const CHEER = [ // câte unul pentru fiecare prag, de la 25 la 1000, fără repetare
    { ref: "1 Samuel 7:12", from: "Până aici" },
    { ref: "Filipeni 4:13" },
    { ref: "1 Samuel 2:2", to: "decât Tine" },
    { ref: "1 Samuel 2:9", to: "preaiubiților Lui" },
    { ref: "Filipeni 1:6" },
    { ref: "1 Samuel 12:22", to: "cel mare" },
    { ref: "1 Samuel 14:6", from: "nimic nu-L" },
    { ref: "Filipeni 4:4", from: "Bucurați" },
    { ref: "1 Samuel 17:37", from: "Domnul, care", to: "ursului" },
    { ref: "Evrei 13:8" },
    { ref: "2 Samuel 10:12", from: "Fii tare", to: "bărbăție" },
    { ref: "Filipeni 2:13" },
    { ref: "2 Samuel 22:2", from: "Domnul este stânca" },
    { ref: "Galateni 6:9" },
    { ref: "2 Samuel 22:3", from: "Dumnezeu este stânca", to: "mă mântuiește" },
    { ref: "Filipeni 4:19" },
    { ref: "2 Samuel 22:29", from: "Tu ești" },
    { ref: "Evrei 10:23", from: "credincios" },
    { ref: "2 Samuel 22:36" },
    { ref: "Filipeni 3:14" },
    { ref: "2 Samuel 22:47", to: "Stânca mea" },
    { ref: "Evrei 4:16", to: "găsim har" },
    { ref: "Filipeni 4:6", to: "de nimic" },
    { ref: "Evrei 13:6", from: "Domnul este ajutorul" },
    { ref: "1 Petru 5:7", from: "aruncați" },
    { ref: "Evrei 12:1", from: "să alergăm" },
    { ref: "Evrei 13:5", from: "Nicidecum", to: "părăsi" },
    { ref: "1 Petru 2:9", from: "sunteți", to: "neam sfânt" },
    { ref: "Evrei 11:6", from: "cine se apropie" },
    { ref: "1 Petru 5:10", from: "Dumnezeul oricărui", to: "veșnică" },
    { ref: "Filipeni 4:7" },
    { ref: "1 Samuel 2:1", from: "Mi se bucură", to: "în Domnul" },
    { ref: "Evrei 10:24" },
    { ref: "1 Petru 4:10" },
    { ref: "2 Samuel 22:4" },
    { ref: "Evrei 13:16" },
    { ref: "1 Petru 4:8" },
    { ref: "Evrei 12:2", from: "Să ne uităm", to: "la Isus" },
    { ref: "1 Petru 3:12", to: "rugăciunile lor" },
    { ref: "Evrei 13:15" },
  ];
  const PHRASES = [
    (n) => `Știi deja ${n} de întrebări!`,
    (n) => `Bravo, ai ajuns la ${n}!`,
    (n) => `Mergi tot înainte: ${n} de întrebări știute!`,
    (n) => `Încă un pas mare: ${n} de întrebări!`,
    (n) => `Frumos! Ai strâns ${n} de răspunsuri corecte.`,
  ];
  const COLORS = ["#e3b341", "#d9503a", "#3f9b5a", "#4f7cc4", "#a45cc9"];

  function verse(item, list) {
    const all = list || [
      ...(typeof VERSES !== "undefined" ? VERSES : []),
      ...(typeof EPISTLES !== "undefined" ? Object.values(EPISTLES).flat() : []),
    ];
    const found = all.find((v) => v.ref === item.ref);
    if (!found) return "";
    let text = found.text.replace(/\{(\d+)\}/g, (_, i) => found.blanks[i].answer);
    if (item.from && text.includes(item.from)) text = text.slice(text.indexOf(item.from));
    if (item.to && text.includes(item.to)) text = text.slice(0, text.indexOf(item.to) + item.to.length);
    text = text.replace(/^[„"\s]+|[”"\s]+$/g, "");
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  // Ce s-a câștigat între două rezumate (FlashcardProgress.summary).
  function milestones(before, after) {
    const out = [];
    after.stops.forEach((s, i) => {
      if (s.total && s.known === s.total && before.stops[i].known < s.total) out.push({ type: "stop", index: i, name: s.name });
    });
    if (after.badge && after.badge !== before.badge) out.push({ type: "badge", name: after.badge });
    if (!out.length && Math.floor(after.known / EVERY) > Math.floor(before.known / EVERY)) {
      out.push({ type: "count", n: Math.floor(after.known / EVERY) * EVERY });
    }
    return out;
  }
  const countVerse = (n) => CHEER[(n / EVERY - 1) % CHEER.length];
  const countText = (n) => PHRASES[(n / EVERY - 1) % PHRASES.length](n);

  function icon(name) {
    const holder = document.createElement("span");
    holder.className = "fc-icon";
    holder.setAttribute("aria-hidden", "true");
    // desen propriu, constant (din flashcard-art.js)
    holder.innerHTML = '<svg viewBox="-4 -4 72 72" fill="none" stroke="#4a3b2a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
      (typeof FlashcardArt !== "undefined" ? FlashcardArt.icon(name) : "") + "</svg>";
    return holder;
  }

  function node(tag, cls, text) {
    const n = document.createElement(tag);
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function burst(count) {
    const box = node("div", "fc-burst");
    box.setAttribute("aria-hidden", "true");
    for (let i = 0; i < count; i++) {
      const bit = node("i", i % 3 === 0 ? "star" : "");
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const far = 90 + Math.random() * 170;
      bit.style.setProperty("--x", `${Math.round(Math.cos(angle) * far)}px`);
      bit.style.setProperty("--y", `${Math.round(Math.sin(angle) * far)}px`);
      bit.style.setProperty("--c", COLORS[i % COLORS.length]);
      bit.style.animationDelay = `${(Math.random() * 0.35).toFixed(2)}s`;
      box.appendChild(bit);
    }
    return box;
  }

  // Arată cardurile pe rând; fiecare se închide cu o atingere sau cu Escape.
  function show(items, done) {
    const list = items.filter((x) => x.type !== "count");
    if (typeof document === "undefined" || !list.length) { if (done) done(); return; }
    const item = list[0];
    const info = item.type === "badge" ? BADGE[item.name] : { ...STOP[item.index], icon: "stone", move: "drop", sparks: 18 };
    if (!info) { show(list.slice(1), done); return; }

    const overlay = node("div", "fc-party" + (item.type === "badge" ? " badge" : ""));
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    const card = node("div", "fc-party-card");
    const emblem = node("div", `fc-emblem ${info.move}`);
    emblem.appendChild(icon(info.icon));
    const title = item.type === "badge" ? `Insignă nouă: ${item.name}!` : `Ai terminat „${item.name}”!`;
    overlay.setAttribute("aria-label", title);
    const ok = node("button", "btn primary", "Continuă");
    ok.type = "button";
    card.append(emblem, node("h3", "fc-party-title", title));
    const text = verse(info);
    if (text) card.append(node("p", "fc-party-verse", `„${text}”`), node("small", "fc-party-ref", info.ref));
    card.appendChild(ok);
    const sparks = burst(info.sparks);
    overlay.append(card, sparks);

    const onKey = (e) => { if (e.key === "Escape") close(); };
    function close() {
      document.removeEventListener("keydown", onKey);
      overlay.remove();
      show(list.slice(1), done);
    }
    overlay.addEventListener("click", (e) => { if (e.target === overlay || e.target === ok) close(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(overlay);
    document.dispatchEvent(new CustomEvent("robotel:bucurie"));   // roboțelul sare de bucurie
    setTimeout(() => sparks.remove(), 2600);
    ok.focus({ preventScroll: true });
  }

  return { EVERY, BADGE, STOP, CHEER, verse, milestones, countVerse, countText, icon, show };
})();

if (typeof module !== "undefined") module.exports = FlashcardCelebrate;
