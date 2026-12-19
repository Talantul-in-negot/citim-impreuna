// Întrebări cu 3 variante de răspuns, deblocate la 100.000 de puncte.
// Sursa: fișele „Geografie 1A" (întrebări) și „Geografie 1B" (răspunsuri) din
// docs/. Cardul i din 1A are răspunsurile pe cardul de la aceeași poziție din
// 1B, întrebarea k ↔ răspunsul k. Variantele greșite sunt alese din răspunsurile
// celorlalte întrebări. Greșelile se înregistrează în jurnalul comun (Statistici),
// de unde le poate arăta și robotul; poziția se păstrează ca să continui de unde ai rămas.
const Flashcards = (() => {
  const MIN_POINTS = 100000;

  const GEOGRAFIE = [
    { q: [
        "În ce loc a ridicat Saul un monument pentru izbânda lui?",
        "Samuel a pus o piatră și a spus că până acolo ajutase Domnul. Ce nume i-a dat?",
        "Dintre toți fiii aceleiași familii, pe cine a uns Samuel ca rege?",
        "După lupta din vale, în ce cetate a ajuns capul uriașului Goliat?",
        "Ce popor stătea față în față cu Israel în Valea Terebinților?",
        "Din ce cetate venea uriașul care i-a sfidat pe israeliți?" ],
      a: [["La Carmel", "1 Samuel 15:12"], ["Eben-Ezer", "1 Samuel 7:12"], ["David", "1 Samuel 16:13"],
          ["La Ierusalim", "1 Samuel 17:54"], ["Filistenii", "1 Samuel 17:2"], ["Din Gat", "1 Samuel 17:4"]] },
    { q: [
        "Cu ajutorul soției, David a scăpat de Saul. Unde s-a stabilit apoi?",
        "În ce loc era fântâna mare și secată?",
        "Ce rege punea condiția scoaterii ochiului drept ca să facă pace?",
        "Coborât pe fereastră de Mical, la cine și în ce cetate s-a adăpostit David?",
        "Naiot se afla în apropierea cărei localități?",
        "În ce cetate slujea preotul Ahimelec?" ],
      a: [["La Naiot", "1 Samuel 19:18"], ["La Secu", "1 Samuel 19:22"], ["Nahaș", "1 Samuel 11:2"],
          ["La Samuel, la Rama", "1 Samuel 19:18"], ["Rama", "1 Samuel 19:18"], ["La Nob", "1 Samuel 21:1"]] },
    { q: [
        "Carul cu chivotul, tras de vaci, s-a oprit în ogorul lui Iosua. Unde era acesta?",
        "Care cetăți ale filistenilor au fost lovite din cauza chivotului?",
        "La Bet-Șemeș au murit mulți. Ce fapt le-a adus pedeapsa?",
        "Cum erau cetățile peste care a venit urgia? a. întărite b. fără ziduri c. israelite",
        "În ce cetate era casa lui Abinadab?",
        "Cum se traduce numele pietrei puse de Samuel, Eben-Ezer?" ],
      a: [["În Bet-Șemeș", "1 Samuel 6:14"], ["Asdod, Gaza, Ascalon, Gat, Ecron", "1 Samuel 6:17"],
          ["Că s-au uitat în chivot", "1 Samuel 6:19"], ["a, b", "1 Samuel 6:18"],
          ["În Chiriat-Iearim", "1 Samuel 7:1"], ["Piatră de ajutor", "1 Samuel 7:12"]] },
    { q: [
        "Samuel i-a spus lui Saul unde va întâlni trei oameni care urcau la Betel. Care era locul?",
        "Cine a întrebat de casa văzătorului și pe cine a întrebat?",
        "Nahaș din Amon a venit cu oastea asupra unei cetăți. Care?",
        "În ce loc a adunat Samuel poporul pentru alegerea primului împărat?",
        "În ce cetate locuia Saul ca împărat?",
        "Unde stătea Saul așezat sub un rodiu?" ],
      a: [["La stejarul din Tabor", "1 Samuel 10:3"], ["Saul lui Samuel", "1 Samuel 9:18"],
          ["Iabesul din Galaad", "1 Samuel 11:1"], ["La Mitpa", "1 Samuel 10:17"],
          ["La Ghibea", "1 Samuel 10:26"], ["Migron", "1 Samuel 14:2"]] },
    { q: [
        "Unde au căzut 18.000 de edomiți înaintea lui David?",
        "Cine a părăsit Lodebarul pentru Ierusalim și de ce?",
        "Ce anume a fost mutat în casa lui Obed-Edom din Gat?",
        "Până la ce râu și-a întins David stăpânirea?",
        "De unde l-au adus oamenii lui David pe Mefiboșet?",
        "După moartea lui Uza, locul a primit numele Pereț-Uza. Ce înseamnă?" ],
      a: [["Valea Sării", "2 Samuel 8:13"], ["Mefiboșet, căci mânca la masa împăratului", "2 Samuel 9:13, 5"],
          ["Chivotul Domnului", "2 Samuel 6:10"], ["Eufrat", "2 Samuel 8:3"],
          ["La Lodebar", "2 Samuel 9:3"], ["Ruperea lui Uza", "2 Samuel 6:8"]] },
    { q: [
        "Unde s-au înfruntat oștile lui David și ale fiului său răsculat?",
        "Ce motiv a dat Absalom ca să plece la Hebron și ce s-a întâmplat în realitate?",
        "Ce om avut din Mahanaim l-a sprijinit pe David?",
        "Cine aștepta la En-Roguel și din ce pricină nu intra în cetate?",
        "În ce conflict a pierit mai mult popor prin pădure decât prin sabie?",
        "În a cui arie a ridicat David un altar pentru Domnul?" ],
      a: [["În pădurea lui Efraim", "2 Samuel 18:6"], ["Că împlinește o juruință – s-a proclamat împărat", "2 Samuel 15:8-10"],
          ["Barzilai", "2 Samuel 19:32"], ["Ionatan și Ahimaaț, ca să nu fie văzuți", "2 Samuel 17:17"],
          ["În războiul dintre David și Absalom", "2 Samuel 18:8"], ["În aria lui Ornan", "2 Samuel 24:25"]] },
    { q: [
        "Ce popor a fost lovit împreună cu zeii și conducătorii lui?",
        "În ce localitate se afla casa Domnului pe vremea Anei?",
        "Completează hotarele Israelului care știa că Samuel e proroc: „de la … până la …”.",
        "Care a fost drumul chivotului capturat: de unde a plecat și unde a ajuns?",
        "În ce cetate își avea casa familia în care s-a născut Samuel?",
        "Din ce ținut era Elcana?" ],
      a: [["Filisteni", "1 Samuel 6:5"], ["La Silo", "1 Samuel 1:3"], ["Dan, Beer-Șeba", "1 Samuel 3:20"],
          ["Din Eben-Ezer la Asdod", "1 Samuel 5:1"], ["Rama", "1 Samuel 1:19"], ["Ramataim-Țofim", "1 Samuel 1:1"]] },
    { q: [
        "Unde a postit poporul și a turnat apă înaintea Domnului?",
        "Ionatan a trecut printre două stânci ascuțite. Cum se numeau?",
        "Prin ce ținuturi a umblat Saul după măgărițe? a. Șalim b. Șaalișa c. Beniamin",
        "În ce cetate judecau fiii lui Samuel?",
        "La ce casă se întorcea Samuel, în ce cetate locuia?",
        "Unde și-a mutat David tatăl și mama ca să fie în siguranță?" ],
      a: [["La Mitpa", "1 Samuel 7:6"], ["Boțeț și Sene", "1 Samuel 14:4"], ["a, b, c", "1 Samuel 9:4"],
          ["La Beer-Șeba", "1 Samuel 8:2"], ["La Rama", "1 Samuel 7:15"], ["Moab", "1 Samuel 22:3"]] },
    { q: [
        "Despre ce cetate s-a spus că era liniștită și credincioasă în Israel?",
        "Ce cetățuie, cucerită de David, a primit numele „Cetatea lui David”?",
        "În ce cetate a domnit David la început, peste Iuda?",
        "Cine a condus oastea regelui din Hațor?",
        "În bocetul său, David cere să nu mai cadă rouă peste niște munți. Care sunt ei?",
        "În al cui mormânt și în ce loc a fost pus Asael?" ],
      a: [["Abel-Bet-Maaca", "2 Samuel 20:19"], ["Sionului", "2 Samuel 5:7, 9"], ["La Hebron", "2 Samuel 2:3, 4"],
          ["Sisera", "1 Samuel 12:9"], ["Ghilboa", "2 Samuel 1:21"], ["În mormântul tatălui său, la Betleem", "2 Samuel 2:32"]] },
    { q: [
        "După uciderea lui Amnon, unde și-a găsit Absalom refugiu?",
        "Unde li s-a spus solilor batjocoriți să rămână până le crește barba?",
        "Ce pârâu a traversat David când a părăsit Ierusalimul din cauza fiului său?",
        "În ce vale și-a ridicat Absalom un stâlp ca amintire?",
        "Cine a mers la Gheșur și l-a readus pe Absalom?",
        "Ce rămășițe au fost înmormântate la Țela?" ],
      a: [["În Gheșur", "2 Samuel 13:37"], ["Ierihon", "2 Samuel 10:5"], ["Chedron", "2 Samuel 15:23"],
          ["În valea împăratului", "2 Samuel 18:18"], ["Ioab", "2 Samuel 14:23"],
          ["Oasele lui Saul, Ionatan și ale celor 7 fii uciși de gabaoniți", "2 Samuel 21:14"]] },
  ];

  // Fiecare întrebare devine o pereche (față/verso); cardurile păstrează ordinea fișei.
  const CARDS = GEOGRAFIE.flatMap((card, c) => card.q.map((question, k) => ({
    id: `geografie-${c + 1}-${k + 1}`,
    category: "Geografie",
    question,
    answer: card.a[k][0],
    ref: card.a[k][1],
  })));

  // Întrebările suplimentare (js/flashcard-data.js, încărcat cu defer) se adaugă la prima folosire.
  let extraAdded = false;
  function cards() {
    if (!extraAdded) {
      let extra = typeof FLASHCARD_EXTRA !== "undefined" ? FLASHCARD_EXTRA : null;
      if (!extra && typeof module !== "undefined") { try { extra = require("./flashcard-data.js"); } catch { extra = null; } }
      if (extra) { CARDS.push(...extra); extraAdded = true; }
    }
    return CARDS;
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
  // Două variante greșite, scrise de mână pentru fiecare întrebare: de același fel cu
  // răspunsul corect (cetate la cetate, persoană la persoană) și verosimile, dar
  // care nu sunt și ele răspunsuri bune. Întrebările cu a/b/c au variante proprii.
  const WRONG = {
    "geografie-1-1": ["La Mitpa", "La Ghilboa"],
    "geografie-1-2": ["Peniel", "Bochim"],
    "geografie-1-3": ["Ionatan", "Eliab"],
    "geografie-1-4": ["La Hebron", "La Gat"],
    "geografie-1-5": ["Amaleciții", "Amoniții"],
    "geografie-1-6": ["Din Ecron", "Din Asdod"],
    "geografie-2-1": ["La Adulam", "La Keila"],
    "geografie-2-2": ["La Mitpa", "La Ghilgal"],
    "geografie-2-3": ["Hanun", "Agag"],
    "geografie-2-4": ["La Ionatan, la Ghibea", "La Ioab, la Hebron"],
    "geografie-2-5": ["Betel", "Mitpa"],
    "geografie-2-6": ["La Silo", "La Gabaon"],
    "geografie-3-1": ["În Chiriat-Iearim", "În Ecron"],
    "geografie-3-2": ["Asdod, Gaza, Betel, Gat, Ecron", "Asdod, Hebron, Ascalon, Gat, Ecron"],
    "geografie-3-3": ["Că au atins chivotul", "Că n-au adus jertfă"],
    "geografie-3-4": ["b, c", "a, c"],
    "geografie-3-5": ["În Bet-Șemeș", "La Silo"],
    "geografie-3-6": ["Piatra legământului", "Piatra mărturiei"],
    "geografie-4-1": ["La stejarul din Mamre", "La stejarul din Betel"],
    "geografie-4-2": ["Samuel lui Saul", "Ionatan lui David"],
    "geografie-4-3": ["Ramot din Galaad", "Ghibea lui Beniamin"],
    "geografie-4-4": ["La Ghilgal", "La Betel"],
    "geografie-4-5": ["La Rama", "La Hebron"],
    "geografie-4-6": ["Betel", "Mihmaș"],
    "geografie-5-1": ["Valea Terebinților", "Valea Refaimilor"],
    "geografie-5-2": ["Mefiboșet, căci s-a certat cu Țiba", "Țiba, căci mânca la masa împăratului"],
    "geografie-5-3": ["Cortul întâlnirii", "Efodul"],
    "geografie-5-4": ["Iordan", "Nil"],
    "geografie-5-5": ["La Ghibea", "La Betleem"],
    "geografie-5-6": ["Piatra lui Uza", "Mormântul lui Uza"],
    "geografie-6-1": ["În pădurea Hereț", "În pădurea Libanului"],
    "geografie-6-2": ["Că aduce o jertfă – a pus la cale moartea lui Ioab", "Că vizitează mormântul tatălui său – a adunat o oaste"],
    "geografie-6-3": ["Șobi", "Machir"],
    "geografie-6-4": ["Ioab și Abișai, ca să nu fie văzuți", "Țadoc și Abiatar, ca să nu fie văzuți"],
    "geografie-6-5": ["În războiul dintre Saul și David", "În războiul dintre David și filisteni"],
    "geografie-6-6": ["În aria lui Boaz", "La Silo"],
    "geografie-7-1": ["Amoniți", "Edomiți"],
    "geografie-7-2": ["La Nob", "La Betel"],
    "geografie-7-3": ["Dan, Hebron", "Betel, Beer-Șeba"],
    "geografie-7-4": ["Din Silo la Ecron", "Din Mitpa la Gat"],
    "geografie-7-5": ["Silo", "Betel"],
    "geografie-7-6": ["Ramot-Galaad", "Ramat-Lehi"],
    "geografie-8-1": ["La Ghilgal", "La Betel"],
    "geografie-8-2": ["Ghibea și Migron", "Șen și Mitpa"],
    "geografie-8-3": ["a, b", "b, c"],
    "geografie-8-4": ["La Rama", "La Betel"],
    "geografie-8-5": ["La Ghilgal", "La Silo"],
    "geografie-8-6": ["Amon", "Edom"],
    "geografie-9-1": ["Gabaon", "Chiriat-Iearim"],
    "geografie-9-2": ["Mahanaimului", "Ierihonului"],
    "geografie-9-3": ["La Ierusalim", "La Ghilgal"],
    "geografie-9-4": ["Abner", "Ioab"],
    "geografie-9-5": ["Carmel", "Tabor"],
    "geografie-9-6": ["În mormântul lui Saul, la Ghibea", "La Hebron, lângă Abner"],
    "geografie-10-1": ["În Betleem", "În Moab"],
    "geografie-10-2": ["Hebron", "Ghilgal"],
    "geografie-10-3": ["Iordan", "Arnon"],
    "geografie-10-4": ["În valea Refaimilor", "În valea Terebinților"],
    "geografie-10-5": ["Abner", "Abișai"],
    "geografie-10-6": ["Oasele lui Abner și Asael", "Oasele lui Absalom și ale celor 3 fii"],
  };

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
    return shuffle([card.answer, ...(card.wrong || WRONG[card.id])], rng);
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
        // s-au adăugat întrebări: șirul se reface, rămânând la aceeași întrebare
        if (o.mode === "all" && o.order.length !== cards().length) {
          const order = chronological(cards()).map((c) => c.id);
          return { ...o, order, i: order.indexOf(o.order[o.i]) };
        }
        return o;
      }
    } catch { /* fără sesiune salvată */ }
    return null;
  }
  const loadSession = () => readSession(keyFor("history")) || readSession(keyFor("all"));
  // Prima întrebare din șir la care contul n-a răspuns încă (nici corect, nici greșit); null fără cont.
  function accountPosition(order) {
    const P = progress(), account = P && P.history();
    if (!account) return null;
    const answered = P.load();
    for (const x of account) answered.add(x.id);
    const i = order.findIndex((id) => !answered.has(id));
    return i < 0 ? 0 : i;
  }
  function saveSession(o) { try { localStorage.setItem(keyFor(o.mode), JSON.stringify(o)); } catch { /* fără stocare: doar în sesiune */ } }
  function clearSession(mode) { try { localStorage.removeItem(keyFor(mode)); } catch { /* nimic */ } }

  // Desenează pagina de întrebări în `host`. Totul textContent (fără HTML).
  function render(host, opts = {}) {
    let session = null;
    if (opts.mistakesOnly) {
      const list = mistakes();
      if (list.length) session = { mode: "mistakes", order: shuffle(list).map((c) => c.id), i: 0, ok: 0 };
    }
    session = session || loadSession() || resume();
    catchUp();
    // parcursul continuă de unde a ajuns contul, și pe alt telefon
    function resume() {
      const o = newAll();
      o.i = accountPosition(o.order) || 0;
      return o;
    }
    function catchUp() {
      if (session.mode !== "all" || session.again) return false;
      const at = accountPosition(session.order);
      if (at === null || at <= session.i) return false;
      session.i = at;
      return true;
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
      b.addEventListener("click", () => { clearSession(session.mode); session = readSession(keyFor("all")) || resume(); draw(); });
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
      back.addEventListener("click", () => { wrap.replaceChildren(...quizNodes); draw(); });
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
        const s = P.summary(cards(), P.load());
        const nodes = [el("h3", "fc-hist-title", "Harta mea"),
          bar(s.badge ? `Insigna: ${s.badge}` : "Toate întrebările", s.pct, `Știi ${s.known} din ${s.total} (${s.pct}%)`)];
        if (s.next) nodes.push(el("p", "fc-counter", `Încă ${s.next.need} până la insigna „${s.next.name}”.`));
        if (party()) nodes.push(shelf(s.pct));
        s.stops.forEach((stop, index) => {
          const row = bar(stop.name, stop.pct, `${stop.known} din ${stop.total} (${stop.pct}%)`);
          if (party() && (stop.pct === 100 || devUnlock())) row.addEventListener("click", () => party().show([{ type: "stop", index, name: stop.name }]));
          nodes.push(row);
        });
        const back = el("button", "btn secondary", "← Înapoi la întrebări");
        back.type = "button";
        back.addEventListener("click", () => { wrap.replaceChildren(...quizNodes); draw(); });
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
      const done = session.all ? "S-au terminat întrebările greșite din istoric!" : "Ai terminat!";
      card.replaceChildren(el("span", "fc-text", `${done} Corecte: ${session.ok} din ${total}.`));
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

    function draw() {
      if (session.i >= session.order.length) { finish(); return; }
      const c = cards().find((x) => x.id === session.order[session.i]);
      const art = themeFor(c);
      card.replaceChildren(drawing(art), questionText(c.question));
      feedback.textContent = "";
      feedback.className = "fc-feedback";
      next.hidden = false;
      next.style.visibility = "hidden";   // locul butonului e rezervat, ca nimic să nu se mute
      counter.textContent = `${session.mode === "mistakes" ? "De repetat · " : session.mode === "history" ? "Istoric greșeli · " : ""}Întrebarea ${session.i + 1} din ${session.order.length}`;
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
      let won = [];
      if (ok) {
        session.ok++;
        const P = progress();
        if (P) {
          const before = P.summary(cards(), P.load());
          P.mark(c.id);
          if (party()) won = party().milestones(before, P.summary(cards(), P.load()));
        }
      }
      log(c, chosen);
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
      feedback.textContent = ok ? "Corect!" : `Greșit. Răspunsul corect: ${c.answer}`;
      for (const w of won) {
        if (w.type !== "count") continue;
        const text = party().verse(party().countVerse(w.n));
        feedback.appendChild(el("span", "fc-cheer", `${party().countText(w.n)} ${text ? `„${text}” (${party().countVerse(w.n).ref})` : ""}`));
      }
      session.i++;                       // la reintrare continui cu întrebarea următoare
      if (session.i < session.order.length) saveSession(session); else clearSession(session.mode);
      next.style.visibility = "visible";
      drawExtra();                       // „De repetat (N)” se actualizează pe loc
      next.focus({ preventScroll: true });
      // cardul vine după o clipă, ca să se vadă întâi răspunsul corect
      if (won.some((w) => w.type !== "count")) setTimeout(() => party().show(won, () => next.focus({ preventScroll: true })), 700);
    }
    next.addEventListener("click", draw);
    draw();
    if (opts.history) showHistory();
    if (progress()) progress().sync().then((ok) => {
      if (!ok) return;
      // abia acum se știe ce e în cont: dacă întrebarea de pe ecran n-a fost atinsă, sărim la locul contului
      if (wrap.querySelector(".fc-opt:not(:disabled)") && catchUp()) draw();
      else if (wrap.querySelector(".fc-map-btn")) drawExtra();
      else if (wrap.querySelector(".fc-hist-title") && opts.history) showHistory();
    });
  }

  return { MIN_POINTS, get CARDS() { return cards(); }, WRONG, isUnlocked, devUnlock, render, themeFor, optionsFor, chronological, mistakes, loadHistory, addHistory, groupByDay, set artMode(v) { artMode = v; }, get artMode() { return artMode; } };
})();

if (typeof module !== "undefined") module.exports = Flashcards;
