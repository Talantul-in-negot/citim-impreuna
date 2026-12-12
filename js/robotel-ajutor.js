/* Robotelul (motorul comun din shared/robotel.v2.js, același site, deci permis de CSP).
   Răspunde DOAR despre folosirea aplicației: puncte, streak, ciclu, categorie, cont.
   Nu caută în versete și nu dă cuvintele lipsă, ca întrecerea să rămână dreaptă.
   Regulile de aici urmează constantele din app.js (POINTS_PER_VERSE, PAGE_CLEAN_BONUS,
   MILESTONE_STEP) și reading-path.js: dacă le schimbi acolo, schimbă și textul de aici. */
(function () {
  if (!window.Robotel) return; // fără motor (offline la prima vizită), aplicația merge normal

  // butoanele din antet care deschid ferestrele aplicației
  const BUTON = { streak: 'streak-btn', stats: 'stats-btn', cont: 'user-chip' };

  // [termen, fereastra de deschis, text de căutat pe pagină (nu e cazul), răspuns]
  const G = [
    ['puncte', null, null, 'Primești 10 puncte pentru fiecare verset completat corect, o singură dată pe ciclu. Dacă termini o pagină fără nicio greșeală, mai primești 20 de puncte bonus.'],
    ['bonus', null, null, 'Sunt două bonusuri: +20 de puncte pentru o pagină terminată fără nicio greșeală și +2.000 de puncte la fiecare 7 zile de citit la rând.'],
    ['streak', 'streak', null, 'Streakul numără zilele la rând în care ai citit cel puțin un capitol întreg, cu toate versetele corecte. O zi nouă începe la 03:00, ora României. La fiecare 7 zile la rând primești +2.000 de puncte.'],
    ['ciclu', null, null, 'Un ciclu este tot parcursul: 1 Samuel, 2 Samuel, apoi epistola categoriei tale. Într-un ciclu, fiecare verset aduce puncte o singură dată și paginile terminate nu se mai reiau. Când termini tot, începe un ciclu nou și poți câștiga din nou puncte.'],
    ['categorie', 'cont', null, 'Categoria de vârstă alege epistola de la finalul parcursului: Iuda (preșcolari – clasa a III-a), 1 Petru (clasele IV–V), Filipeni (VI–VII), Galateni (VIII–IX), Evrei (X–XI și adulții). O schimbi din contul tău (👤). Dacă se schimbă epistola, ea începe de la prima pagină; punctele câștigate rămân.'],
    ['epistola', 'cont', null, 'Epistola vine după 1 și 2 Samuel și depinde de categoria de vârstă: Iuda, 1 Petru, Filipeni, Galateni sau Evrei. O schimbi alegând altă categorie din contul tău (👤).'],
    ['clasament', 'stats', null, 'Clasamentul și statisticile tale sunt la butonul 🏆, sus. Ca să apari în clasament, intră în cont.'],
    ['statistici', 'stats', null, 'Statisticile tale și clasamentul sunt la butonul 🏆, sus.'],
    ['pagina urmatoare', null, null, 'Butonul „Pagina următoare →” apare după ce toate cuvintele de pe pagină sunt corecte.'],
  ];

  // întrebările se compară fără diacritice și cu litere mici
  const FAQ = [
    // întâi: nu dăm cuvintele lipsă
    [/(raspuns|cuvant).*(verset|lipsa|corect)|ce cuvant|ajuta.*(complet|verset)|spune.*cuvant/, null, 'Cuvântul lipsă îl găsești singur, citind cu atenție versetul, așa e drept pentru toți. Te ajut cu orice despre aplicație: puncte, streak, categorie, cont.'],
    [/uitat.*parol|parol.*uitat|nu mai stiu.*parol/, null, 'Aplicația nu are buton de recuperare a parolei. Roagă un adult să ia legătura cu organizatorii.'],
    // parola și contul sunt aici, nu în glosar: glosarul are întâietate și ar răspunde și la „am uitat parola contului”
    [/parol/, null, 'Din contul tău (👤) alegi „Schimbă parola”. Ai nevoie de parola actuală; cea nouă are între 6 și 50 de caractere. După salvare intri din nou, cu parola nouă.'],
    [/\bcont(ul|ului)?\b|conect|autentific|loghez|intru in/, 'cont', 'Cu un cont îți păstrezi rezultatul pe orice dispozitiv și apari în clasament. Intri cu numele de utilizator și parola, de la butonul 👤. Fără cont poți citi doar pentru antrenament.'],
    [/gresit|greseal|gresesc/, null, 'Un cuvânt greșit se colorează în roșu și poți alege din nou. Nu pierzi puncte, dar pagina nu mai primește bonusul de 20 pentru „fără greșeli”.'],
    [/cum (citesc|joc|merge|functioneaza)|ce fac|cum incep/, null, 'Citește pagina: are cel mult 5 versete. În fiecare verset lipsește un cuvânt; alege-l din listă, apoi apasă „Verifică”. Când toate sunt corecte, apare „Pagina următoare →”.'],
    [/continu|unde am ramas|de unde (incep|citesc)/, null, 'Când ești în cont, aplicația te duce singură la prima pagină pe care n-ai terminat-o, pe orice dispozitiv.'],
    [/(reiau|repet|din nou).*pagin|pagin.*(din nou|inapoi)/, null, 'O pagină terminată nu se mai poate relua în același ciclu. Când termini tot parcursul, începe un ciclu nou și o poți citi din nou.'],
    [/1000|o mie|verset.*(ecran|apare)/, null, 'La fiecare 1.000 de puncte apare pe ecran un verset despre Cuvântul lui Dumnezeu.'],
    [/03|ora 3|trei dimineata|cand incepe ziua|miezul noptii/, null, 'Pentru streak, o zi nouă începe la 03:00, ora României, ca să se numere și cititul de seară târziu.'],
  ];

  Robotel.init({
    titlu: 'Întreabă robotelul',
    subtitlu: 'Te ajut să folosești aplicația.',
    salut: 'Salut! Te ajut cu aplicația: puncte, streak, categorie, cont.',
    negasit: 'Nu știu asta. Întreabă-mă despre puncte, streak, ciclu, categorie sau cont.',
    nota: 'Răspund doar despre aplicație. Cuvintele lipsă din versete le găsești singur.',
    glosar: G,
    faq: FAQ,
    sinonime: [['streak', 'zile la rand', 'serie'], ['puncte', 'punctaj', 'scor'], ['clasament', 'top']],
    sugestii: ['Cum primesc puncte?', 'Ce este streakul?', 'Ce este un ciclu?', 'Cum schimb categoria?'],
    deschide: f => { const b = BUTON[f] && document.getElementById(BUTON[f]); if (b) b.click(); },
    zona: 'main',
  });

  // cât e deschisă o fereastră a aplicației (cont, streak, categorie), robotelul se ascunde, ca să nu acopere butoanele
  const st = document.createElement('style');
  st.textContent = 'body:has(.modal-backdrop:not([hidden])) .mascot,body:has(.modal-backdrop:not([hidden])) .helper-pop{display:none}';
  document.head.append(st);
})();
