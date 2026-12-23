/* Robotelul (motorul comun din shared/robotel.v2.js, același site, deci permis de CSP).
   Răspunde despre folosirea aplicației (puncte, streak, parcurs, categorie, cont) și caută în versete,
   ca elevii să citească. Versetele se arată întregi, așa cum sunt în Biblie (cuvântul care lipsește în joc e completat).
   Regulile de aici urmează constantele din app.js (POINTS_PER_VERSE, PAGE_CLEAN_BONUS,
   MILESTONE_STEP) și reading-path.js: dacă le schimbi acolo, schimbă și textul de aici. */
(function () {
  if (!window.Robotel) return; // fără motor (offline la prima vizită), aplicația merge normal

  // butoanele din antet care deschid ferestrele aplicației
  const BUTON = { streak: 'streak-btn', stats: 'stats-btn', cont: 'user-chip' };

  // [termen, fereastra de deschis, text de căutat pe pagină (nu e cazul), răspuns]
  const G = [
    ['puncte', null, null, 'Primești 10 puncte pentru fiecare verset completat corect, o singură dată pe parcurs. Dacă termini o pagină fără nicio greșeală, mai primești 20 de puncte bonus. La întrebările care se deschid de la 100.000 de puncte, fiecare întrebare nimerită aduce 5 puncte, o singură dată.'],
    ['bonus', null, null, 'Sunt două bonusuri: +20 de puncte pentru o pagină terminată fără nicio greșeală și +2.000 de puncte la fiecare 7 zile de citit la rând.'],
    ['streak', 'streak', null, 'Streakul numără zilele la rând în care ai citit cel puțin un capitol întreg, cu toate versetele corecte. O zi nouă începe la 03:00, ora României. La fiecare 7 zile la rând primești +2.000 de puncte.'],
    ['parcurs', null, null, 'Un parcurs înseamnă să citești tot: 1 Samuel, 2 Samuel, apoi epistola categoriei tale. Într-un parcurs, fiecare verset aduce puncte o singură dată și paginile terminate nu se mai reiau. Când termini tot, începe un parcurs nou și poți câștiga din nou puncte.'],
    ['categorie', 'cont', null, 'Categoria de vârstă alege epistola de la finalul parcursului: Iuda (preșcolari – clasa a III-a), 1 Petru (clasele IV–V), Filipeni (VI–VII), Galateni (VIII–IX), Evrei (X–XI și adulții). O schimbi din contul tău (👤). Dacă se schimbă epistola, ea începe de la prima pagină; punctele câștigate rămân.'],
    ['epistola', 'cont', null, 'Epistola vine după 1 și 2 Samuel și depinde de categoria de vârstă: Iuda, 1 Petru, Filipeni, Galateni sau Evrei. O schimbi alegând altă categorie din contul tău (👤).'],
    ['clasament', 'stats', null, 'Clasamentul și statisticile tale sunt la butonul 🏆, sus. Ca să apari în clasament, intră în cont.'],
    ['statistici', 'stats', null, 'Statisticile tale și clasamentul sunt la butonul 🏆, sus.'],
    ['pagina urmatoare', null, null, 'Butonul „Pagina următoare →” apare după ce toate cuvintele de pe pagină sunt corecte.'],
  ];

  // întrebările se compară fără diacritice și cu litere mici
  const FAQ = [
    // întâi: nu dăm cuvintele lipsă
    [/(raspuns|cuvant).*(verset|lipsa|corect)|ce cuvant|ajuta.*(complet|verset)|spune.*cuvant/, null, 'Cuvântul lipsă îl alegi tu în joc, citind cu atenție versetul. Dacă vrei să citești un verset sau un capitol întreg, caută-l aici după un cuvânt sau după referință, de exemplu 1 Samuel 17. Te ajut și cu aplicația: puncte, streak, categorie, cont.'],
    [/uitat.*parol|parol.*uitat|nu mai stiu.*parol/, null, 'Aplicația nu are buton de recuperare a parolei. Roagă un adult să ia legătura cu organizatorii.'],
    // parola și contul sunt aici, nu în glosar: glosarul are întâietate și ar răspunde și la „am uitat parola contului”
    [/parol/, null, 'Din contul tău (👤) alegi „Schimbă parola”. Ai nevoie de parola actuală; cea nouă are între 6 și 50 de caractere. După salvare intri din nou, cu parola nouă.'],
    [/\bcont(ul|ului)?\b|conect|autentific|loghez|intru in/, 'cont', 'Cu un cont îți păstrezi rezultatul pe orice dispozitiv și apari în clasament. Intri cu numele de utilizator și parola, de la butonul 👤. Fără cont poți citi doar pentru antrenament.'],
    [/gresit|greseal|gresesc/, null, 'Un cuvânt greșit se colorează în roșu și poți alege din nou. Nu pierzi puncte, dar pagina nu mai primește bonusul de 20 pentru „fără greșeli”.'],
    [/cum (citesc|joc|merge|functioneaza)|ce fac|cum incep/, null, 'Citește pagina: are cel mult 5 versete. În fiecare verset lipsește un cuvânt; alege-l din listă, apoi apasă „Verifică”. Când toate sunt corecte, apare „Pagina următoare →”.'],
    [/continu|unde am ramas|de unde (incep|citesc)/, null, 'Când ești în cont, aplicația te duce singură la prima pagină pe care n-ai terminat-o, pe orice dispozitiv.'],
    [/(reiau|repet|din nou).*pagin|pagin.*(din nou|inapoi)/, null, 'O pagină terminată nu se mai poate relua în același parcurs. Când termini tot, începe un parcurs nou și o poți citi din nou.'],
    [/1000|o mie|verset.*(ecran|apare)/, null, 'La fiecare 1.000 de puncte apare pe ecran un verset despre Cuvântul lui Dumnezeu.'],
    [/03|ora 3|trei dimineata|cand incepe ziua|miezul noptii/, null, 'Pentru streak, o zi nouă începe la 03:00, ora României, ca să se numere și cititul de seară târziu.'],
  ];

  // versetele din date (cele din joc), ca text de citit: fără element în pagină și fără buton de salt
  function versete() {
    const surse = [];
    if (typeof VERSES_1SAMUEL !== 'undefined') surse.push(VERSES_1SAMUEL);
    if (typeof VERSES_2SAMUEL !== 'undefined') surse.push(VERSES_2SAMUEL);
    if (typeof EPISTLES !== 'undefined') Object.values(EPISTLES).forEach(l => surse.push(l));
    return surse.flat().map(v => ({
      term: v.ref,
      kind: 'Verset',
      text: v.text.replace(/\{(\d+)\}/g, (m, i) => (v.blanks && v.blanks[+i] && v.blanks[+i].answer) || m), // cuvântul lipsă din joc, pus la locul lui
      buton: false,
    }));
  }

  // „1 Samuel 17” = tot capitolul de citit; „1 Samuel 17:4” = versetul (cu buton pentru tot capitolul).
  // Motorul ignoră numerele din întrebare, deci referințele se tratează aici; restul merge la răspunsul implicit.
  let INDEX = null;
  function indexVersete() {
    if (INDEX) return INDEX;
    INDEX = new Map(); // carte normalizată -> { nume, cap: Map(capitol -> [{ vs, text }]) }
    for (const v of versete()) {
      const m = v.term.match(/^(.*) (\d+):(\d+)$/);
      if (!m) continue;
      const k = Robotel.norm(m[1]);
      if (!INDEX.has(k)) INDEX.set(k, { nume: m[1], cap: new Map() });
      const cap = INDEX.get(k).cap, n = +m[2];
      if (!cap.has(n)) cap.set(n, []);
      cap.get(n).push({ vs: +m[3], text: v.text });
    }
    return INDEX;
  }
  function dupaReferinta(q, R) {
    const m = R.norm(q).match(/^((?:[123] )?[a-z]+) (\d+)(?: (\d+))?$/);
    const carte = m && indexVersete().get(m[1]);
    if (!carte) return null;
    const { h } = R, ch = +m[2], vs = m[3] ? +m[3] : null, lista = carte.cap.get(ch);
    if (!lista) {
      const caps = [...carte.cap.keys()];
      return { gasit: false, noduri: [h('div', { class: 'helper-card' }, h('p', {}, `${carte.nume} are capitolele ${Math.min(...caps)}–${Math.max(...caps)} în aplicație. Capitolul ${ch} nu e aici.`))] };
    }
    const verse = vs == null ? lista : lista.filter(x => x.vs === vs);
    if (!verse.length) return { gasit: false, noduri: [h('div', { class: 'helper-card' }, h('p', {}, `${carte.nume} ${ch} are versetele 1–${lista[lista.length - 1].vs}. Versetul ${vs} nu e aici.`))] };
    const rand = x => h('p', {}, h('b', { style: 'display:inline' }, x.vs + ' '), x.text);
    return { gasit: true, noduri: [h('div', { class: 'helper-card' }, h('p', { class: 'helper-kind' }, `${carte.nume} ${ch}${vs == null ? '' : ':' + vs}`), ...verse.map(rand),
      vs == null ? null : h('button', { type: 'button', class: 'btn sec', onclick: () => R.ask(`${carte.nume} ${ch}`) }, 'Citește tot capitolul'))] };
  }

  // „Ce întrebări am greșit?”: doar întrebările cu 3 variante la care ai greșit și nu le-ai corectat încă
  // (jurnalul vine din Flashcards/Statistici). Apare doar dacă pagina de întrebări e deblocată.
  function intrebariGresite(q, R) {
    const b = document.getElementById('cards-btn');
    if (!b || b.hidden || typeof Flashcards === 'undefined') return null;
    if (!/(intrebari\w*.*gres\w*|gres\w*.*intrebari\w*)/.test(R.norm(q))) return null;
    const { h } = R, lista = Flashcards.mistakes();
    if (!lista.length) return { gasit: true, noduri: [h('div', { class: 'helper-card' }, h('p', {}, 'Nu ai nicio întrebare greșită de repetat. Bravo!'),
      Flashcards.loadHistory().length ? h('button', { type: 'button', class: 'btn sec', onclick: () => { if (typeof renderCards === 'function') renderCards({ history: true }); } }, 'Istoric greșeli') : null)] };
    const rand = c => h('p', {}, h('b', { style: 'display:inline' }, c.question), h('br'), 'Corect: ' + c.answer + ' (' + c.ref + ')');
    return { gasit: true, noduri: [h('div', { class: 'helper-card' },
      h('p', { class: 'helper-kind' }, lista.length + (lista.length === 1 ? ' întrebare greșită' : ' întrebări greșite')),
      ...lista.slice(0, 10).map(rand),
      lista.length > 10 ? h('p', {}, '… și încă ' + (lista.length - 10) + '.') : null,
      h('button', { type: 'button', class: 'btn sec', onclick: () => { if (typeof renderCards === 'function') renderCards({ mistakesOnly: true }); } }, 'Repetă greșelile'),
      h('button', { type: 'button', class: 'btn sec', onclick: () => { if (typeof renderCards === 'function') renderCards({ history: true }); } }, 'Istoric greșeli'))] };
  }

  if (window.Statistici) Statistici.start({ app: 'citim-impreuna', eticheta: 'Citim împreună', player: false });
  Robotel.init({
    titlu: 'Întreabă robotelul',
    subtitlu: 'Te ajut cu aplicația și caut în versete.',
    salut: 'Salut! Te ajut cu aplicația (puncte, streak, categorie, cont) și caut în versete: scrie un cuvânt sau o referință, de ex. Goliat sau 1 Samuel 17.',
    negasit: 'Nu am găsit. Încearcă un cuvânt din verset sau întreabă despre puncte, streak, parcurs, categorie sau cont.',
    nota: 'Caut în versete (așa cum sunt în Biblie) și în regulile aplicației.',
    cunostinte: versete,
    raspunde: (q, R) => intrebariGresite(q, R) || dupaReferinta(q, R) || R.implicit(q),
    pot: 'îți spun cum merge aplicația și caut în versete',
    progres: 'Cu un cont (butonul 👤) îți regăsești rezultatul pe orice dispozitiv: intri cu același nume și aceeași parolă.',
    exerseaza: () => null, // secțiunile din statistici sunt capitole deja citite
    glosar: G,
    faq: FAQ,
    sinonime: [['parcurs', 'ciclu'], ['streak', 'zile la rand', 'serie'], ['puncte', 'punctaj', 'scor'], ['clasament', 'top']],
    sugestii: ['Cum primesc puncte?', 'Ce este streakul?', 'Ce este un parcurs?', 'Cum schimb categoria?'],
    deschide: f => { const b = BUTON[f] && document.getElementById(BUTON[f]); if (b) b.click(); },
    zona: 'main',
  });

  // „Salut [nume]!” în loc de titlul implicit, cât timp cineva e conectat; app.js îl reapelează la conectare/deconectare
  const salut = n => Robotel.titlu(n ? 'Salut ' + n + '!' : null);
  window.RobotelNume = salut;
  try { salut(typeof Auth !== 'undefined' ? Auth.currentUser() : null); } catch (e) { /* sesiunea se încarcă: app.js îl apelează după */ }

  // cât e deschisă o fereastră a aplicației (cont, streak, categorie), robotelul se ascunde, ca să nu acopere butoanele
  const st = document.createElement('style');
  st.textContent = 'body:has(.modal-backdrop:not([hidden])) .mascot,body:has(.modal-backdrop:not([hidden])) .helper-pop{display:none}'
    // antetul ferestrei în mov, ca antetul aplicației
    + '.helper-head{background:var(--accent)}.helper-pop{border-color:var(--accent)}'
    // toate butoanele ferestrei (Întreabă, Citește tot capitolul…) ca „Continuă”: mov, text alb, aceeași umbră
    + '.helper-pop .btn{background:var(--accent);color:#fff;box-shadow:0 3px 10px rgba(76,58,163,.35)}';
  document.head.append(st);
})();
