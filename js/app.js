/* Citim împreună — cel mult 5 versete pe pagină; fiecare capitol începe o pagină nouă. */

const PAGE_SIZE = 5;
const POINTS_PER_VERSE = 10;
const PAGE_CLEAN_BONUS = 20;
const CHEERS = ["Bravo!", "Excelent!", "Minunat!", "Felicitări!", "Super!"];
const STORAGE_SCORE = "ci_score";
const STORAGE_PROGRESS = "ci_progress";
const STORAGE_USER = "ci_user";
const STORAGE_CYCLE = "ci_cycle";
const STORAGE_PAGE_LAYOUT = "ci_page_layout";
const PAGE_LAYOUT_VERSION = "chapters-v1";
const STORAGE_PAGE_MISTAKES = "ci_page_mistakes";

// La fiecare prag de 1000 de puncte, un verset despre Cuvânt apare pe ecran.
// Se arată în ordine (pragul N → versetul N), iar când lista se termină se
// reia de la început. Indexul vine din scor, deci e identic pe orice dispozitiv.
const MILESTONE_STEP = 1000;
// Versetul din inima de la streak; nu apare și la pragurile de puncte.
const STREAK_VERSE = { text: "Strâng Cuvântul Tău în inima mea, ca să nu păcătuiesc împotriva Ta!", ref: "Psalmul 119:11" };
const MILESTONE_VERSES = [
  { text: "Cuvântul Tău este o candelă pentru picioarele mele și o lumină pe cărarea mea.", ref: "Psalmul 119:105" },
  { text: "Cartea aceasta a legii să nu se depărteze de gura ta; cugetă asupra ei zi și noapte, căutând să faci tot ce este scris în ea, căci atunci vei izbândi în toate lucrările tale și atunci vei lucra cu înțelepciune.", ref: "Iosua 1:8" },
  { text: "Fiți împlinitori ai Cuvântului, nu numai ascultători, înșelându-vă singuri.", ref: "Iacov 1:22" },
  { text: "Frica de Domnul este curată și ține pe vecie; judecățile Domnului sunt adevărate, toate sunt drepte. Ele sunt mai de preț decât aurul, decât mult aur curat.", ref: "Psalmul 19:9-10a" },
  { text: "Căci sfatul este o candelă, învățătura este o lumină, iar îndemnul și mustrarea sunt calea vieții.", ref: "Proverbele 6:23" },
  { text: "Ține sfaturile mele și vei trăi.", ref: "Proverbele 7:2" },
  { text: "Cerul și pământul vor trece, dar cuvintele Mele nu vor trece.", ref: "Matei 24:35" },
  { text: "Dacă rămâneți în Cuvântul Meu, atunci sunteți într-adevăr ucenicii Mei. Veți cunoaște adevărul, iar adevărul vă va face liberi.", ref: "Ioan 8:31b-32" },
  { text: "Tu ești adăpostul și scutul meu; îmi pun speranța în Cuvântul Tău.", ref: "Psalmul 119:114" },
  { text: "Căci Domnul dă înțelepciune; din gura Lui iese cunoștință și pricepere.", ref: "Proverbele 2:6" },
  { text: "Fiule, să nu se depărteze învățăturile acestea de ochii tăi: păstrează înțelepciunea și chibzuința.", ref: "Proverbele 3:21" },
];

const SAMUEL_VERSES = VERSES;
const SAMUEL_PAGE_COUNT = buildChapterPages(SAMUEL_VERSES, PAGE_SIZE).length;
let PAGES = buildChapterPages(SAMUEL_VERSES, PAGE_SIZE);
let totalPages = PAGES.length;

// Verset → indexul paginii pe care se află (pentru sincronizarea progresului
// între dispozitive, calculată din evenimentele stocate în Supabase).
let REF_PAGE = new Map(PAGES.flatMap((verses, pageIndex) => verses.map((v) => [v.ref, pageIndex])));
const CHAPTER_SIZES = new Map();
for (const verse of VERSES) {
  const chapterRef = verse.ref.replace(/:\d+$/, "");
  CHAPTER_SIZES.set(chapterRef, (CHAPTER_SIZES.get(chapterRef) || 0) + 1);
}

function chapterMetaForRef(ref) {
  const chapter_ref = ref.replace(/:\d+$/, "");
  return { chapter_ref, chapter_size: CHAPTER_SIZES.get(chapter_ref) || 0 };
}

["ci_daily_reminder_enabled", "ci_daily_reminder_time", "ci_daily_reminder_last_sent"].forEach((key) => localStorage.removeItem(key));
try { indexedDB.deleteDatabase("citim-impreuna-settings"); } catch { /* nimic de curățat */ }

// Desenele 3D (steluță, flacără, cupă, Biblie) sunt simboluri SVG definite în index.html.
function icon(name) {
  return `<svg class="ico ico-${name}" viewBox="0 0 64 64" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

const el = {
  score: document.getElementById("score"),
  scoreChip: document.getElementById("score-chip"),
  progress: document.getElementById("progress"),
  streakStars: document.getElementById("streak-stars"),
  streakCaption: document.getElementById("streak-caption"),
  streakToday: document.getElementById("streak-today"),
  container: document.getElementById("verses-container"),
  cheer: document.getElementById("cheer"),
  checkBtn: document.getElementById("check-btn"),
  nextBtn: document.getElementById("next-btn"),
  userChip: document.getElementById("user-chip"),
  userName: document.getElementById("user-name"),
  logoutBtn: document.getElementById("logout-btn"),
  statsBtn: document.getElementById("stats-btn"),
  readBtn: document.getElementById("read-btn"),
  cardsBtn: document.getElementById("cards-btn"),
  streakBtn: document.getElementById("streak-btn"),
  streakCount: document.getElementById("streak-count"),
  streakModal: document.getElementById("streak-modal"),
  streakCloseBtn: document.getElementById("streak-close-btn"),
  streakHeadline: document.getElementById("streak-headline"),
  streakMonthDays: document.getElementById("streak-month-days"),
  streakBest: document.getElementById("streak-best"),
  streakMonthTitle: document.getElementById("streak-month-title"),
  streakGrid: document.getElementById("streak-grid"),
  streakPrev: document.getElementById("streak-prev"),
  streakNext: document.getElementById("streak-next"),
  bookTitle: document.getElementById("book-title"),
  // auth modal
  authModal: document.getElementById("auth-modal"),
  authForm: document.getElementById("auth-form"),
  authLogged: document.getElementById("auth-logged"),
  authUsernameDisplay: document.getElementById("auth-username-display"),
  appVersion: document.getElementById("app-version"),
  loginUsername: document.getElementById("login-username"),
  loginPassword: document.getElementById("login-password"),
  loginError: document.getElementById("login-error"),
  loginBtn: document.getElementById("login-btn"),
  authLogoutBtn: document.getElementById("auth-logout-btn"),
  authCloseBtn: document.getElementById("auth-close-btn"),
  registerBtn: document.getElementById("register-btn"),
  registerCategory: document.getElementById("register-category"),
  registerFields: document.getElementById("register-fields"),
  authIntro: document.getElementById("auth-intro"),
  accountCategory: document.getElementById("account-category"),
  changeCategoryBtn: document.getElementById("change-category-btn"),
  changePasswordBtn: document.getElementById("change-password-btn"),
  passwordForm: document.getElementById("change-password-form"),
  currentPassword: document.getElementById("current-password"),
  newPassword: document.getElementById("new-password"),
  confirmPassword: document.getElementById("confirm-password"),
  passwordError: document.getElementById("password-error"),
  passwordSuccess: document.getElementById("password-success"),
  passwordSaveBtn: document.getElementById("password-save-btn"),
  passwordCancelBtn: document.getElementById("password-cancel-btn"),
  categoryModal: document.getElementById("category-modal"),
  readingCategory: document.getElementById("reading-category"),
  categoryError: document.getElementById("category-error"),
  categoryWarning: document.getElementById("category-warning"),
  categorySaveBtn: document.getElementById("category-save-btn"),
  categoryCancelBtn: document.getElementById("category-cancel-btn"),
  categoryLogoutBtn: document.getElementById("category-logout-btn"),
};

let score = parseInt(localStorage.getItem(STORAGE_SCORE), 10) || 0;
let page = parseInt(localStorage.getItem(STORAGE_PROGRESS), 10) || 0;
// Ciclul curent = de câte ori a parcurs toată cartea (1+2 Samuel). Crește doar
// la terminarea completă. Fiecare verset aduce puncte o dată PER CICLU, deci
// reluarea unei pagini în același ciclu nu mai adaugă puncte.
let cycle = parseInt(localStorage.getItem(STORAGE_CYCLE), 10) || 0;
let userName = "";
let readingProfile = null;
let categoryOwnerId = null;
let readingEpistleRevision = 0;
let categoryReady = false;
let sessionSyncPromise = null;
let sessionSyncOwner = null;
let categorySaving = false;
// Contul al cărui progres a fost adus cel puțin o dată pe acest dispozitiv.
const STORAGE_SYNCED = "ci_progress_synced";
let progressLoading = false;
// Cât așteaptă „Verifică” după progres la o conexiune slabă. Un telefon care nu
// a primit niciodată progresul rămâne blocat și după acest timp.
const PROGRESS_WAIT_MS = 5000;
let progressWaitOver = false;
// Crește la fiecare „Verifică”: o sincronizare pornită înainte e depășită.
let answersGiven = 0;
// Pagina de citire e pe ecran (nu statisticile sau întrebările).
let readingScreen = true;
// Categoria contului nu s-a putut citi de pe server și nu există o copie locală.
let profileLoadFailed = false;
let readingStreakDays = null;
let readingStreakStatus = null;
let streakFetchPromise = null;
let streakFetchOwner = null;
let hadMistake = false;

function pageMistakeKey(cycleNumber = cycle, pageNumber = page) {
  const ref = PAGES[pageNumber]?.[0]?.ref;
  const revision = ReadingPath.isSamuelRef(ref) ? "" : `:${readingEpistleRevision}`;
  return `${cycleNumber}:${ref || pageNumber}${revision}`;
}

function hasPageMistake(cycleNumber = cycle, pageNumber = page) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PAGE_MISTAKES) || "{}");
    return saved[pageMistakeKey(cycleNumber, pageNumber)] === true ||
      (pageNumber < SAMUEL_PAGE_COUNT && saved[`${cycleNumber}:${pageNumber}`] === true);
  } catch {
    return false;
  }
}

// Memoria telefonului poate fi plină (e comună tuturor aplicațiilor de pe site). Starea
// rămâne atunci doar în pagină; verificarea și trimiterea răspunsurilor merg mai departe.
function storeLocal(key, value) {
  try { localStorage.setItem(key, value); } catch { /* fără stocare */ }
}

function setPageMistake(cycleNumber = cycle, pageNumber = page) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_PAGE_MISTAKES) || "{}");
  } catch {
    // Reset a corrupted local state instead of blocking the game.
  }
  saved[pageMistakeKey(cycleNumber, pageNumber)] = true;
  storeLocal(STORAGE_PAGE_MISTAKES, JSON.stringify(saved));
}

function clearPageMistake(cycleNumber = cycle, pageNumber = page) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PAGE_MISTAKES) || "{}");
    delete saved[pageMistakeKey(cycleNumber, pageNumber)];
    if (pageNumber < SAMUEL_PAGE_COUNT) delete saved[`${cycleNumber}:${pageNumber}`];
    storeLocal(STORAGE_PAGE_MISTAKES, JSON.stringify(saved));
  } catch {
    localStorage.removeItem(STORAGE_PAGE_MISTAKES);
  }
}

function save() {
  storeLocal(STORAGE_SCORE, String(score));
  storeLocal(STORAGE_PROGRESS, String(page));
  storeLocal(STORAGE_CYCLE, String(cycle));
}

// Progresul local (page/cycle/score/pagini rezolvate) nu era legat de contul
// Supabase logat — la schimbarea contului pe același browser, progresul
// vechiului cont "scurgea" în cel nou (syncProgressFromCloud face doar
// Math.max cu ce e local, deci un cont nou moștenea o pagină avansată).
// STORAGE_USER ține user_id-ul ultimului cont logat pe acest dispozitiv;
// dacă diferă de cel curent, resetăm local înainte de sync — dar doar dacă
// exista deja un cont anterior (altfel, un cititor anonim care își face
// primul cont chiar trebuie să-și păstreze progresul citit fără login).
function resetLocalProgressForAccountSwitch() {
  score = 0;
  page = 0;
  cycle = 0;
  solvedThisCycle = new Set();
  correctThisCycle = new Set();
  creditedThisCycle = new Set();
  hadMistake = false;
  readingProfile = null;
  categoryReady = false;
  categoryOwnerId = null;
  readingStreakDays = null;
  readingStreakStatus = null;
  localStorage.removeItem(STORAGE_PAGE_MISTAKES);
  localStorage.removeItem(STORAGE_SOLVED);
  localStorage.removeItem(STORAGE_CORRECT);
  localStorage.removeItem(STORAGE_CREDITED);
  // Progresul șters trebuie adus din nou, inclusiv la revenirea la contul vechi.
  localStorage.removeItem(STORAGE_SYNCED);
  save();
}

// Contul căruia îi aparține starea din memoria ACESTUI tab. Nu se poate citi
// din STORAGE_USER la fiecare verificare: dacă utilizatorul schimbă contul în
// alt tab, acela rescrie STORAGE_USER, iar acest tab ar vedea „același cont"
// și ar păstra progresul lui A atribuit lui B.
let localStateOwner = localStorage.getItem(STORAGE_USER);

// Jurnalul de răspunsuri (shared/statistici.v1.js) are o singură cheie pe aplicație,
// fără cont: robotelul i-ar arăta unui copil greșelile altuia de pe același telefon.
// La schimbarea contului, lista celui vechi se pune deoparte și revine a celui nou.
// Nu punem contul în cheia „stat:”: ecranul comun arată toate cheile cu acest prefix.
const STORAGE_STATS_OWNER = "ci_stats_owner";
const STATS_KEYS = ["stat:citim-impreuna", "stat:citim-intrebari"];

function switchLocalStats(currentId) {
  // Proprietarul se citește din stocare, nu din memoria tabului: dacă alt tab a
  // făcut deja schimbul, aici nu se mai face o dată. Prima dată: ultimul cont conectat.
  const owner = localStorage.getItem(STORAGE_STATS_OWNER) || localStorage.getItem(STORAGE_USER);
  if (owner && owner !== currentId) {
    for (const key of STATS_KEYS) {
      const previous = localStorage.getItem(key);
      const own = localStorage.getItem(`ci_${key}:${currentId}`);
      // Întâi se eliberează locul, ca schimbul să meargă și cu stocarea aproape plină.
      localStorage.removeItem(key);
      localStorage.removeItem(`ci_${key}:${currentId}`);
      if (previous !== null) storeLocal(`ci_${key}:${owner}`, previous);
      if (own !== null) storeLocal(key, own);
    }
  }
  storeLocal(STORAGE_STATS_OWNER, currentId);
}

function guardAgainstAccountSwitch() {
  const currentId = typeof Auth !== "undefined" && Auth.getUserId ? Auth.getUserId() : null;
  if (!currentId) return;
  switchLocalStats(currentId);
  if (localStateOwner && localStateOwner !== currentId) {
    resetLocalProgressForAccountSwitch();
  }
  localStateOwner = currentId;
  storeLocal(STORAGE_USER, currentId);
}

// Pagini deja terminate complet (corect) în ciclul curent — interzice reluarea
// lor (din reload de browser sau din „← Înapoi la citire"), ca să nu se poată
// da aceeași pagină de mai multe ori consecutiv fără să înceapă un ciclu nou.
const STORAGE_SOLVED = "ci_solved_pages";
function loadSolvedThisCycle() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_SOLVED) || "null");
    if (raw && raw.cycle === cycle) return new Set(raw.pages);
  } catch {
    // ignorăm date corupte, pornim de la un set gol
  }
  return new Set();
}
let solvedThisCycle = loadSolvedThisCycle();
const STORAGE_CORRECT = "ci_correct_verses";
let correctThisCycle = new Set();
try {
  const raw = JSON.parse(localStorage.getItem(STORAGE_CORRECT) || "null");
  if (raw?.cycle === cycle) {
    correctThisCycle = new Set(raw.refs);
    readingEpistleRevision = Number(raw.epistle_revision) || 0;
  }
} catch { /* ignorăm progresul corupt */ }
const STORAGE_CREDITED = "ci_credited_verses";
let creditedThisCycle = new Set(correctThisCycle);
try {
  const raw = JSON.parse(localStorage.getItem(STORAGE_CREDITED) || "null");
  if (raw?.cycle === cycle) raw.refs.forEach(ref => creditedThisCycle.add(ref));
} catch { /* Păstrăm referințele corecte când istoricul local este corupt. */ }
function saveCorrectThisCycle() {
  storeLocal(STORAGE_CORRECT, JSON.stringify({ cycle, refs: [...correctThisCycle], epistle_revision: readingEpistleRevision }));
  storeLocal(STORAGE_CREDITED, JSON.stringify({ cycle, refs: [...creditedThisCycle] }));
}
function saveSolvedThisCycle() {
  storeLocal(STORAGE_SOLVED, JSON.stringify({ cycle, pages: [...solvedThisCycle] }));
  saveCorrectThisCycle();
}

function migrateLocalPagination() {
  if (localStorage.getItem(STORAGE_PAGE_LAYOUT) === PAGE_LAYOUT_VERSION) return;
  const oldPageRefs = (oldPage) => VERSES.slice(oldPage * PAGE_SIZE, (oldPage + 1) * PAGE_SIZE);
  const correctRefs = new Set([...correctThisCycle, ...[...solvedThisCycle].flatMap((oldPage) => oldPageRefs(oldPage).map((v) => v.ref))]);
  correctThisCycle = correctRefs;
  const currentRef = oldPageRefs(page)[0]?.ref;
  page = REF_PAGE.get(currentRef) ?? 0;
  solvedThisCycle = new Set(PAGES.flatMap((verses, index) =>
    verses.every((v) => correctRefs.has(v.ref)) ? [index] : []
  ));

  // Fără referința versetului greșit, păstrăm avertizarea pe fiecare pagină
  // nouă care intersectează vechea pagină cu greșeli.
  const mistakes = {};
  try {
    const oldMistakes = JSON.parse(localStorage.getItem(STORAGE_PAGE_MISTAKES) || "{}");
    for (const [key, wasWrong] of Object.entries(oldMistakes)) {
      if (!wasWrong) continue;
      const [oldCycle, oldPage] = key.split(":").map(Number);
      if (!Number.isInteger(oldCycle) || !Number.isInteger(oldPage)) continue;
      for (const verse of oldPageRefs(oldPage)) {
        mistakes[`${oldCycle}:${REF_PAGE.get(verse.ref)}`] = true;
      }
    }
  } catch { /* un istoric local corupt nu blochează migrarea */ }
  storeLocal(STORAGE_PAGE_MISTAKES, JSON.stringify(mistakes));
  save();
  saveSolvedThisCycle();
  storeLocal(STORAGE_PAGE_LAYOUT, PAGE_LAYOUT_VERSION);
}
migrateLocalPagination();
// Versiunile vechi puteau păstra doar paginile rezolvate, fără lista versetelor.
for (const solvedPage of solvedThisCycle) {
  for (const verse of PAGES[solvedPage] || []) {
    correctThisCycle.add(verse.ref);
    creditedThisCycle.add(verse.ref);
  }
}

function hasReadingCategory() {
  return categoryReady && !!ReadingPath.getCategory(readingProfile?.category_id) && categoryOwnerId === Auth.getUserId();
}

function isCurrentPathEvent(event) {
  return REF_PAGE.has(event.verse_ref) && (ReadingPath.isSamuelRef(event.verse_ref) ||
    Number(event.epistle_revision || 0) === readingEpistleRevision);
}

function categoryCacheKey(owner) { return `ci_reading_profile:${owner}`; }

function cachedReadingProfile(owner) {
  try {
    const profile = JSON.parse(localStorage.getItem(categoryCacheKey(owner)) || "null");
    return ReadingPath.getCategory(profile?.category_id) && Number.isInteger(profile.epistle_revision) ? profile : null;
  } catch { return null; }
}

function applyReadingProfile(profile, owner) {
  if (owner !== Auth.getUserId()) return;
  if (!ReadingPath.getCategory(profile?.category_id)) {
    readingProfile = null;
    categoryOwnerId = owner;
    categoryReady = false;
    renderPage();
    openCategoryModal();
    return;
  }
  const revision = Number(profile.epistle_revision) || 0;
  // Profilul se recitește la fiecare revenire în aplicație; dacă e același, pagina
  // (cu ce a ales deja copilul) sau ecranul de întrebări rămâne neatins.
  if (hasReadingCategory() && readingProfile.category_id === profile.category_id
    && revision === readingEpistleRevision) return;
  const verses = ReadingPath.buildVerses(profile.category_id, SAMUEL_VERSES, EPISTLES);
  if (revision !== readingEpistleRevision) {
    correctThisCycle = new Set([...correctThisCycle].filter(ReadingPath.isSamuelRef));
  }
  readingEpistleRevision = revision;
  readingProfile = profile;
  categoryOwnerId = owner;
  PAGES = buildChapterPages(verses, PAGE_SIZE);
  totalPages = PAGES.length;
  REF_PAGE = new Map(PAGES.flatMap((items, index) => items.map(verse => [verse.ref, index])));
  CHAPTER_SIZES.clear();
  for (const verse of verses) {
    const chapter = verse.ref.replace(/:\d+$/, "");
    CHAPTER_SIZES.set(chapter, (CHAPTER_SIZES.get(chapter) || 0) + 1);
  }
  solvedThisCycle = new Set(PAGES.flatMap((items, index) => items.every(verse => correctThisCycle.has(verse.ref)) ? [index] : []));
  page = firstUnsolvedPage(solvedThisCycle);
  if (page < 0) page = totalPages - 1;
  categoryReady = true;
  storeLocal(categoryCacheKey(owner), JSON.stringify(profile));
  save();
  saveSolvedThisCycle();
  el.accountCategory.textContent = ReadingPath.getCategory(profile.category_id).label;
  renderPage();
}

async function loadReadingProfile(owner) {
  let profile;
  if (profileLoadFailed) {
    profileLoadFailed = false;
    renderPage();
  }
  try {
    profile = await Tracker.fetchOwnProfile();
  } catch (error) {
    if (owner !== Auth.getUserId()) return false;
    profile = cachedReadingProfile(owner);
    if (!profile) {
      // Nu deschidem fereastra de categorie: copilul o are poate deja aleasă,
      // iar fără server nici nu o poate salva.
      categoryReady = false;
      profileLoadFailed = true;
      renderPage();
      return false;
    }
  }
  if (owner !== Auth.getUserId()) return false;
  try {
    applyReadingProfile(profile, owner);
    return hasReadingCategory();
  } catch (error) {
    categoryReady = false;
    renderPage();
    openCategoryModal();
    setAuthError(el.categoryError, error.message || "Categoria nu poate fi încărcată. Reîncarcă aplicația.");
    return false;
  }
}

// Mesaj vizibil (nu doar în consolă) pentru probleme de sincronizare pe care
// utilizatorul trebuie să le știe; rămâne până îl închide.
function showSyncNotice(text) {
  document.querySelector(".sync-notice")?.remove();
  const notice = document.createElement("div");
  notice.className = "sync-notice";
  notice.setAttribute("role", "status");
  const message = document.createElement("p");
  message.textContent = text;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "btn secondary";
  close.textContent = "Am înțeles";
  close.addEventListener("click", () => notice.remove());
  notice.append(message, close);
  document.body.appendChild(notice);
}

const EPISTLE_NAMES = { iuda: "Iuda", "1petru": "1 Petru", filipeni: "Filipeni", galateni: "Galateni", evrei: "Evrei" };
// Categoria pentru care utilizatorul a confirmat deja avertismentul de schimbare.
let categoryChangeConfirmed = null;

function resetCategoryWarning() {
  categoryChangeConfirmed = null;
  el.categoryWarning.hidden = true;
  el.categoryWarning.textContent = "";
  el.categorySaveBtn.textContent = "Salvează categoria";
}

// Avertisment doar când schimbarea mută cititorul pe ALTĂ epistolă (atunci epistola
// nouă începe de la prima pagină). Două categorii cu aceeași epistolă (ex. 18–35 și
// 35+) nu pierd nimic, deci nu cer confirmare.
function categoryChangeWarning(categoryId) {
  if (!hasReadingCategory()) return null;
  const from = ReadingPath.getCategory(readingProfile.category_id);
  const to = ReadingPath.getCategory(categoryId);
  if (!from || !to || from.epistle === to.epistle) return null;
  const fromName = EPISTLE_NAMES[from.epistle];
  const toName = EPISTLE_NAMES[to.epistle];
  return `Schimbi epistola din ${fromName} în ${toName}. ${toName} începe de la prima pagină, iar ce ai citit din ${fromName} nu se mai numără pe traseul tău. Punctele câștigate se păstrează, dar versetele pentru care ai primit deja puncte în acest parcurs nu mai aduc puncte a doua oară.`;
}

function openCategoryModal() {
  resetCategoryWarning();
  el.categoryModal.hidden = false;
  el.readingCategory.value = readingProfile?.category_id || "";
  el.categoryError.hidden = true;
  el.categoryCancelBtn.hidden = !hasReadingCategory();
  el.readingCategory.focus();
}

async function handleCategorySave() {
  if (categorySaving) return;
  const category = el.readingCategory.value;
  if (!ReadingPath.getCategory(category)) {
    setAuthError(el.categoryError, "Alege categoria de vârstă.");
    return;
  }
  const warning = categoryChangeWarning(category);
  if (warning && categoryChangeConfirmed !== category) {
    // Primul click arată avertismentul; salvarea se face abia la confirmare.
    categoryChangeConfirmed = category;
    el.categoryError.hidden = true;
    el.categoryWarning.textContent = warning;
    el.categoryWarning.hidden = false;
    el.categorySaveBtn.textContent = "Da, schimb categoria";
    // Pe telefon fereastra se derulează: butonul de confirmare trebuie să fie la vedere.
    el.categorySaveBtn.scrollIntoView({ block: "nearest" });
    return;
  }
  const owner = Auth.getUserId();
  categorySaving = true;
  el.categorySaveBtn.disabled = true;
  el.categorySaveBtn.textContent = "Se salvează…";
  try {
    // O sincronizare deja pornită poate aplica, după salvare, categoria/revizia
    // veche citită înainte de ea; categorySaving oprește pornirea alteia noi.
    if (sessionSyncPromise) await sessionSyncPromise.catch(() => {});
    if (owner !== Auth.getUserId()) return;
    // Profilul autoritativ decide: prima categorie se salvează ÎNAINTE de trimiterea
    // cozii (serverul respinge evenimentele unui cont fără categorie, deci un cont
    // vechi cu răspunsuri Samuel în așteptare altfel nu și-ar putea alege niciodată
    // categoria); doar schimbările ulterioare cer întâi coada goală.
    const current = await Tracker.fetchOwnProfile();
    if (owner !== Auth.getUserId()) return;
    const initial = !current.category_id;
    if (!initial) {
      await Tracker.flush();
      if (Tracker.hasPendingEvents()) throw new Error("Răspunsurile tale încă se sincronizează. Conectează-te la internet și încearcă din nou.");
    }
    const profile = await Tracker.saveCategory(category, { initial });
    if (owner !== Auth.getUserId()) return;
    applyReadingProfile(profile, owner);
    el.categoryModal.hidden = true;
    resetCategoryWarning();
    hideAuthModal();
    categorySaving = false;
    await syncSessionFromCloud();
  } catch (error) {
    if (owner === Auth.getUserId()) setAuthError(el.categoryError, error.message || "Categoria nu a putut fi salvată. Încearcă din nou.");
  } finally {
    categorySaving = false;
    el.categorySaveBtn.disabled = false;
    // La o eroare păstrăm confirmarea: utilizatorul reîncearcă dintr-un singur click.
    el.categorySaveBtn.textContent = categoryChangeConfirmed ? "Da, schimb categoria" : "Salvează categoria";
  }
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Fără cont logat, `score` e doar o valoare locală veche a acestui browser (alt
// browser / browserul încorporat al unei aplicații are alt spațiu de stocare),
// iar afișată ca fiind a utilizatorului dădea impresia că a pierdut puncte.
// Cât timp nu există sesiune afișăm „–", nu o cifră care nu e a lui.
function renderScore() {
  const loggedIn = !!userName;
  const ownsScore = loggedIn && Auth.getUserId() === localStorage.getItem(STORAGE_USER);
  el.score.textContent = ownsScore ? score : "–";
  // Întrebările cu variante se deblochează la 50.000 de puncte.
  el.cardsBtn.hidden = !((ownsScore || Flashcards.devUnlock()) && Flashcards.isUnlocked(score));
  if (!el.cardsBtn.hidden) Flashcards.load();   // ca robotul să aibă greșelile și fără pagina de întrebări
  el.scoreChip.title = loggedIn
    ? (ownsScore ? "Punctajul tău" : "Se încarcă punctajul…")
    : "Conectează-te ca să-ți vezi punctajul";
}

function updateScore(points) {
  const before = score;
  score += points;
  renderScore();
  el.scoreChip.classList.add("bump");
  setTimeout(() => el.scoreChip.classList.remove("bump"), 200);
  save();
  // Doar creșterile din joc declanșează pragul (nu sincronizarea din cloud,
  // care setează scorul direct și ar putea sări peste mai multe praguri odată).
  const m = Math.floor(score / MILESTONE_STEP);
  if (m > Math.floor(before / MILESTONE_STEP)) {
    // mică pauză, ca mesajul de pagină completată să apuce să se vadă întâi
    milestonePending = true; // sărbătoarea paginii se retrage în fața ei
    setTimeout(() => showMilestone(m), 900);
  }
}

// Ordinea sărbătorilor: 7 zile > 1000 de puncte / zi completată > pagină completată.
// Cea mai mare o înlocuiește pe cea mai mică (efectul de pe canvas dispare, nu se suprapun).
let milestonePending = false;

// Ecran special la pragul de m×1000 puncte — scenă cinematică: o Biblie
// deschisă (fotografie reală, licență liberă Pixabay), cu fasciculul de
// lumină CSS și versetul plutind deasupra ei.
function showMilestone(m) {
  milestonePending = false;
  if (document.querySelector(".sc-overlay")) return; // scena de 7 zile e deasupra
  const verse = MILESTONE_VERSES[(m - 1) % MILESTONE_VERSES.length];
  const overlay = document.createElement("div");
  overlay.className = "milestone-overlay";
  // stele care urcă plutind din carte, ca în fotografia de referință
  const sparks = Array.from({ length: 20 }, () =>
    `<span class="m-spark" style="left:${(31.3 + Math.random() * 40).toFixed(1)}%;` +
    `animation-delay:${(0.9 + Math.random() * 3).toFixed(2)}s;` +
    `animation-duration:${(2.2 + Math.random() * 2).toFixed(2)}s;` +
    `font-size:${(8 + Math.random() * 12).toFixed(0)}px"></span>`
  ).join("");
  overlay.innerHTML = `
    <div class="milestone-scene">
      <img class="m-book-bg" src="media/bible-book.webp?v=1" alt="" />
      <div class="m-shade"></div>
      <div class="m-beam"></div>
      <div class="m-glow"></div>
      ${sparks}
      <div class="m-verse">
        <h2>${icon("star")} ${m * MILESTONE_STEP} de puncte!</h2>
        <p class="milestone-verse">„${verse.text}”</p>
        <p class="milestone-ref">${verse.ref}</p>
        <button class="btn primary">Continuă →</button>
      </div>
    </div>`;
  overlay.querySelector("button").addEventListener("click", () => overlay.remove());
  document.body.appendChild(overlay);
  document.dispatchEvent(new CustomEvent("robotel:bucurie"));
}

// Câte trimiteri fuseseră acceptate când s-a cerut ultimul punctaj (-1 = necitit):
// dacă între timp au plecat altele, punctajul trebuie cerut din nou.
let scoreReadAt = -1;

async function syncScoreFromServer() {
  const owner = Auth.getUserId();
  const sends = Tracker.sends();
  scoreReadAt = -1;
  const serverScore = await Tracker.fetchOwnScore();
  if (owner !== Auth.getUserId()) return;
  if (!Number.isFinite(serverScore) || serverScore < 0) return;
  scoreReadAt = sends;
  score = serverScore;
  renderScore();
  save();
}


function readingDayNumber(timestamp) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US-u-ca-gregory", {
    timeZone: "Europe/Bucharest", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value);
  // Folosim ora locală pentru a păstra pragul 03:00 inclusiv la schimbarea DST.
  const localDay = Date.UTC(get("year"), get("month") - 1, get("day")) / 86400000;
  return localDay - (get("hour") < 3 ? 1 : 0);
}

// Refolosește criteriul serverului: un capitol are toate versetele corecte
// în aceeași zi de citire (03:00–02:59, Europe/Bucharest).
function calculateReadingStreak(events, baselineAt) {
  const baseline = baselineAt ? Date.parse(baselineAt) : 0;
  const chaptersByDay = new Map();
  for (const event of events) {
    if (!event.correct || !event.chapter_ref || !event.chapter_size) continue;
    const recorded = Date.parse(event.recorded_at);
    if (!Number.isFinite(recorded) || recorded <= baseline) continue;
    const day = readingDayNumber(recorded);
    if (day == null) continue;
    if (!chaptersByDay.has(day)) chaptersByDay.set(day, new Map());
    const chapters = chaptersByDay.get(day);
    const chapter = chapters.get(event.chapter_ref) || { expected: 0, verses: new Set() };
    chapter.expected = Math.max(chapter.expected, Number(event.chapter_size) || 0);
    chapter.verses.add(event.verse_ref);
    chapters.set(event.chapter_ref, chapter);
  }

  const qualifyingDays = new Set();
  for (const [day, chapters] of chaptersByDay) {
    if ([...chapters.values()].some((chapter) => chapter.expected > 0 && chapter.verses.size >= chapter.expected)) {
      qualifyingDays.add(day);
    }
  }
  return streakFromDays(qualifyingDays);
}

// Șirul curent și recordul din zilele cu un capitol terminat (de la server
// sau calculate mai sus din evenimente).
function streakFromDays(qualifyingDays) {

  let cursor = readingDayNumber(Date.now());
  const today = cursor;
  const todayCompleted = qualifyingDays.has(today);
  if (cursor == null) return { days: 0, todayCompleted: false, day: null, qualifyingDays, best: 0 };
  if (!qualifyingDays.has(cursor)) cursor--;
  let streak = 0;
  while (qualifyingDays.has(cursor)) {
    streak++;
    cursor--;
  }
  let best = 0;
  let run = 0;
  let previous = null;
  for (const day of [...qualifyingDays].sort((a, b) => a - b)) {
    run = previous != null && day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { days: streak, todayCompleted, day: today, qualifyingDays, best };
}

function renderReadingStreak() {
  const stars = [...el.streakStars.children];
  stars.forEach((star) => {
    star.classList.remove("is-today", "is-pending");
    star.removeAttribute("data-label");
  });
  if (readingStreakDays == null) {
    stars.forEach((star) => star.classList.remove("is-lit"));
    const label = userName ? "Se încarcă progresul…" : "Conectează-te ca să vezi streakul";
    el.streakCaption.textContent = label;
    el.streakStars.setAttribute("aria-label", label);
    el.streakToday.textContent = "";
    el.streakToday.classList.remove("is-earned");
    el.streakCount.textContent = "–";
    el.streakBtn.classList.remove("is-lit");
    el.streakBtn.setAttribute("aria-label", userName ? "Streakul tău se încarcă" : "Streakul tău: conectează-te ca să-l vezi");
    el.streakHeadline.textContent = "";
    if (!userName) el.streakModal.hidden = true;
    return;
  }

  const todayCompleted = readingStreakStatus?.todayCompleted === true;
  // După un ciclu de șapte zile, ziua încă necâștigată începe un rând nou.
  const daysTowardBonus = todayCompleted
    ? ((readingStreakDays - 1) % 7) + 1
    : readingStreakDays % 7;
  stars.forEach((star, index) => star.classList.toggle("is-lit", index < daysTowardBonus));
  const todayStar = stars[todayCompleted ? daysTowardBonus - 1 : daysTowardBonus];
  todayStar.classList.add("is-today");
  todayStar.classList.toggle("is-pending", !todayCompleted);
  todayStar.setAttribute("data-label", "Azi");
  const todayLabel = todayCompleted
    ? "Steluța de azi este câștigată ✓"
    : "Pentru steluța de azi, completează un capitol.";
  el.streakToday.textContent = todayLabel;
  el.streakToday.classList.toggle("is-earned", todayCompleted);
  const nextBonusIn = 7 - (readingStreakDays % 7);
  const dayWord = readingStreakDays === 1 ? "zi" : "zile";
  const detail = readingStreakDays === 0
    ? "0 zile la rând · completează un capitol pentru prima zi"
    : `${readingStreakDays} ${dayWord} la rând · bonusul următor în ${nextBonusIn} ${nextBonusIn === 1 ? "zi" : "zile"}`;
  el.streakCaption.textContent = detail;
  el.streakStars.setAttribute("aria-label", `${daysTowardBonus} din 7 stele aprinse. ${todayLabel} ${detail}`);

  // Butonul din antet: flacăra se aprinde doar când ziua de azi e îndeplinită.
  el.streakCount.textContent = String(readingStreakDays);
  el.streakBtn.classList.toggle("is-lit", todayCompleted);
  el.streakBtn.setAttribute("aria-label",
    `Streak: ${readingStreakDays} ${dayWord} la rând. ${todayCompleted ? "Ziua de azi este îndeplinită." : "Azi încă nu ai terminat un capitol."}`);
  el.streakHeadline.textContent = `${readingStreakDays} ${dayWord} la rând`;
  el.streakBest.textContent = String(Math.max(readingStreakStatus?.best || 0, readingStreakDays));
  if (el.streakModal.hidden === false) renderStreakCalendar();
}

const STREAK_WEEKDAYS = ["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"];
let streakView = null; // { year, month } afișate în calendar

function streakMonthOf(day) {
  const date = new Date(day * 86400000);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

// Luna de afișat, cu zilele îndeplinite; luni la început de săptămână.
function buildStreakMonth(year, month, doneDays, today) {
  const first = Date.UTC(year, month, 1) / 86400000;
  const lead = (new Date(first * 86400000).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = Array.from({ length: lead }, () => null);
  let done = 0;
  for (let index = 0; index < length; index++) {
    const day = first + index;
    const isDone = doneDays.has(day);
    if (isDone) done++;
    cells.push({ label: index + 1, done: isDone, today: day === today, future: day > today });
  }
  return { cells, done };
}

function renderStreakCalendar() {
  const status = readingStreakStatus;
  const today = status?.day ?? readingDayNumber(Date.now());
  const doneDays = status?.qualifyingDays || new Set();
  const current = streakMonthOf(today);
  if (!streakView) streakView = current;
  const earliest = doneDays.size ? streakMonthOf(Math.min(...doneDays)) : current;
  const index = (view) => view.year * 12 + view.month;
  const { cells, done } = buildStreakMonth(streakView.year, streakView.month, doneDays, today);
  const title = new Intl.DateTimeFormat("ro-RO", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(streakView.year, streakView.month, 1)));
  el.streakMonthTitle.textContent = title.charAt(0).toUpperCase() + title.slice(1);
  el.streakMonthDays.textContent = String(done);
  el.streakPrev.disabled = index(streakView) <= index(earliest);
  el.streakNext.disabled = index(streakView) >= index(current);
  el.streakGrid.replaceChildren(...cells.map((cell) => {
    const node = document.createElement("span");
    if (!cell) return node;
    node.className = "day" + (cell.done ? " is-done" : "") + (cell.today ? " is-today" : "") + (cell.future ? " is-future" : "");
    node.textContent = String(cell.label);
    if (cell.done) node.setAttribute("aria-label", `${cell.label}: zi îndeplinită`);
    return node;
  }));
}

function openStreakModal() {
  if (!userName) {
    showAuthModal();
    return;
  }
  streakView = null;
  el.streakModal.hidden = false;
  renderStreakCalendar();
  el.streakCloseBtn.focus();
}

function closeStreakModal() {
  el.streakModal.hidden = true;
}

function shiftStreakMonth(delta) {
  if (!streakView) return;
  const total = streakView.year * 12 + streakView.month + delta;
  streakView = { year: Math.floor(total / 12), month: total % 12 };
  renderStreakCalendar();
}

async function refreshReadingStreak({ afterWrite = false } = {}) {
  if (!userName || !Tracker.enabled) {
    readingStreakDays = null;
    renderReadingStreak();
    return;
  }
  // Cererea aparține contului care a pornit-o, identificat prin id: două conturi
  // pot avea același nume afișat (sergiu@citim.app și sergiu@test.com), iar o
  // cerere încă în curs a contului anterior nu are voie să fie refolosită.
  const requestedOwner = Auth.getUserId();
  if (streakFetchPromise && streakFetchOwner === requestedOwner) {
    if (!afterWrite) return streakFetchPromise;
    await streakFetchPromise;
    if (requestedOwner !== Auth.getUserId()) return;
  }
  renderReadingStreak();
  const pending = (async () => {
    try {
      const readingData = await Tracker.fetchOwnReadingData();
      if (requestedOwner !== Auth.getUserId()) return;
      if (!readingData) return;
      readingStreakStatus = readingData.days
        ? streakFromDays(new Set(readingData.days))
        : calculateReadingStreak(readingData.events, readingData.baselineAt);
      readingStreakDays = readingStreakStatus.days;
      renderReadingStreak();
      const milestoneShown = maybeCelebrateStreak(readingStreakStatus);
      if (afterWrite) maybeShowDailyStreak(readingStreakStatus, { skip: milestoneShown });
    } catch {
      // Păstrăm ultima valoare confirmată când rețeaua e offline.
      if (requestedOwner === Auth.getUserId() && readingStreakDays == null) {
        const label = "Streakul nu este disponibil acum";
        el.streakCaption.textContent = label;
        el.streakStars.setAttribute("aria-label", label);
      }
    }
  })().finally(() => {
    if (streakFetchPromise === pending) streakFetchPromise = null;
  });
  streakFetchOwner = requestedOwner;
  streakFetchPromise = pending;
  return pending;
}

function buildVerseCard(v) {
  const card = document.createElement("section");
  card.className = "card";

  const ref = document.createElement("div");
  ref.className = "ref";
  ref.textContent = v.ref;
  card.appendChild(ref);

  const verse = document.createElement("p");
  verse.className = "verse";

  const parts = v.text.split(/(\{\d+\})/);
  for (const part of parts) {
    const m = part.match(/^\{(\d+)\}$/);
    if (!m) {
      verse.appendChild(document.createTextNode(part));
      continue;
    }
    const blank = v.blanks[Number(m[1])];
    const select = document.createElement("select");
    select.className = "blank";
    select.dataset.answer = blank.answer;
    select.dataset.ref = v.ref;
    select.setAttribute("aria-label", `Cuvântul lipsă din ${v.ref}`);

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "— alege —";
    placeholder.disabled = true;
    placeholder.selected = true;
    select.appendChild(placeholder);

    for (const word of shuffle(blank.options)) {
      const opt = document.createElement("option");
      opt.value = word;
      opt.textContent = word;
      select.appendChild(opt);
    }
    select.addEventListener("change", () => select.classList.remove("wrong"));
    verse.appendChild(select);
  }
  card.appendChild(verse);
  return card;
}

// Card de citire pentru o pagină deja terminată în acest ciclu — arată cuvintele
// corecte direct, fără select-uri, ca utilizatorul să nu poată răspunde din nou.
function buildSolvedVerseCard(v) {
  const card = document.createElement("section");
  card.className = "card";

  const ref = document.createElement("div");
  ref.className = "ref";
  ref.textContent = v.ref;
  card.appendChild(ref);

  const verse = document.createElement("p");
  verse.className = "verse";

  const parts = v.text.split(/(\{\d+\})/);
  for (const part of parts) {
    const m = part.match(/^\{(\d+)\}$/);
    if (!m) {
      verse.appendChild(document.createTextNode(part));
      continue;
    }
    const blank = v.blanks[Number(m[1])];
    const span = document.createElement("span");
    span.className = "locked";
    span.textContent = blank.answer;
    verse.appendChild(span);
  }
  card.appendChild(verse);
  return card;
}

// Cât timp categoria contului conectat nu a venit de pe server, nu cerem
// alegerea ei: ori se încarcă, ori serverul nu răspunde și se poate reîncerca.
function renderReadingGate() {
  let text = "Alege categoria de vârstă din cont pentru a începe sau continua lectura.";
  const unresolved = !!userName && categoryOwnerId !== Auth.getUserId();
  if (unresolved) {
    text = profileLoadFailed
      ? "Nu pot contacta serverul. Verifică internetul și apasă „Reîncearcă”."
      : "Se încarcă lectura ta…";
  }
  el.container.innerHTML = `<section class="card"><p>${text}</p>${unresolved && profileLoadFailed
    ? '<button class="btn primary retry-sync" type="button">Reîncearcă</button>' : ""}</section>`;
  el.container.querySelector(".retry-sync")?.addEventListener("click", retrySync);
}

function retrySync() {
  profileLoadFailed = false;
  renderPage();
  syncSessionFromCloud();
}

// Punctele făcute pe pagina curentă (se adună între apăsările pe „Verifică”); se afișează la sărbătoarea paginii.
let pageEarned = 0;

function renderPage() {
  readingScreen = true;
  pageEarned = 0;
  if (!hasReadingCategory()) {
    el.bookTitle.textContent = "Citim împreună";
    el.progress.textContent = "";
    renderReadingGate();
    el.checkBtn.hidden = true;
    el.nextBtn.hidden = true;
    el.cheer.hidden = true;
    return;
  }
  hadMistake = hasPageMistake();

  // Pagină deja terminată corect în acest ciclu, ultima din carte — se
  // consideră ciclul încheiat (poate fi cazul unui reload chiar înainte ca
  // temporizatorul de celebrare să apuce să declanșeze showFinal()).
  if (solvedThisCycle.has(page) && page + 1 >= totalPages) {
    showFinal();
    return;
  }

  const pageVerses = PAGES[page] || [];

  el.progress.textContent = `Pagina ${page + 1} din ${totalPages}`;
  const firstRef = pageVerses[0]?.ref || "";
  el.bookTitle.textContent = ReadingPath.bookName(firstRef);
  el.cheer.hidden = true;
  el.cheer.innerHTML = "";
  el.container.innerHTML = "";

  if (solvedThisCycle.has(page)) {
    // Deja rezolvată — arătăm versetele complete, fără posibilitatea de a
    // răspunde din nou (blochează reluarea consecutivă a aceleiași pagini).
    el.checkBtn.hidden = true;
    el.nextBtn.hidden = false;
    for (const v of pageVerses) {
      el.container.appendChild(buildSolvedVerseCard(v));
    }
  } else {
    el.checkBtn.hidden = false;
    updateCheckButton();
    el.nextBtn.hidden = true;
    for (const v of pageVerses) {
      el.container.appendChild(correctThisCycle.has(v.ref) ? buildSolvedVerseCard(v) : buildVerseCard(v));
    }
  }

  upgradeOldMistakes();

  const firstChapter = firstStepsChapter();
  if (firstChapter) el.container.prepend(buildFirstSteps(firstChapter));

  updateSceneBackground(pageVerses);
}

/* --- Fundal animat pe canvas: scenă colorată aleasă după tema paginii --- */
let lastSceneId = null;
function updateSceneBackground(pageVerses) {
  if (typeof pickScene !== "function" || typeof SceneEngine === "undefined") return;
  const scene = pickScene(pageVerses, page, lastSceneId);
  lastSceneId = scene.id;
  // oglindire pe paginile impare, ca aceeași temă să nu arate identic
  SceneEngine.show(scene, page % 2 === 1);
}

// Pe un telefon nou (sau rămas în urmă față de altul) pagina locală nu e cea
// reală. Serverul ignoră fără eroare versetele deja rezolvate într-un parcurs
// anterior, deci răspunsurile date înainte de sincronizare s-ar pierde.
// Fără internet sau după PROGRESS_WAIT_MS, un dispozitiv care are deja progresul
// citește ca înainte; dacă e totuși în urmă, află din Tracker.needsResync().
function waitingForProgress() {
  if (!Tracker.enabled || !userName) return false;
  if (progressLoading && !progressWaitOver && navigator.onLine !== false) return true;
  return localStorage.getItem(STORAGE_SYNCED) !== Auth.getUserId()
    && page === 0 && cycle === 0 && correctThisCycle.size === 0 && solvedThisCycle.size === 0;
}

function updateCheckButton() {
  const waiting = waitingForProgress();
  el.checkBtn.disabled = waiting && progressLoading;
  el.checkBtn.textContent = !waiting ? "Verifică"
    : progressLoading ? "Se încarcă progresul tău…" : "Reîncearcă încărcarea progresului";
}

// Ce se vede la reluarea unei greșeli: versetul cu locul liber, în cel mult 160
// de caractere (limita jurnalului comun), deci în jurul cuvântului lipsă.
function mistakeQuestion(select) {
  let before = "";
  let after = "";
  let found = false;
  for (const node of select.parentNode.childNodes) {
    if (node === select) { found = true; continue; }
    const text = node.nodeName === "SELECT" ? "…" : node.textContent;
    if (found) after += text; else before += text;
  }
  const head = `${select.dataset.ref}: `;
  const room = 150 - head.length;
  const right = Math.min(after.length, Math.max(Math.floor(room / 2), room - before.length));
  const left = Math.min(before.length, room - right);
  const cutBefore = left < before.length ? `…${before.slice(-left).replace(/^\S*\s/, "")}` : before;
  const cutAfter = right < after.length ? `${after.slice(0, right).replace(/\s\S*$/, "")}…` : after;
  return `${head}${cutBefore}______${cutAfter}`;
}

// Greșelile salvate înainte aveau doar referința. Se completează cu versetul și
// variantele, pe loc; numerele rămân. Cheia se schimbă odată cu textul, ca
// aceeași greșeală să nu apară de două ori.
function upgradeOldMistakes() {
  const key = STATS_KEYS[0];
  const raw = localStorage.getItem(key);
  if (!raw || !raw.includes(": cuvântul lipsă")) return;
  let data;
  try { data = JSON.parse(raw); } catch { return; }
  if (!Array.isArray(data?.g)) return;

  const verses = new Map(PAGES.flat().map((v) => [v.ref, v]));
  const merged = new Set();
  let changed = false;
  for (const mistake of data.g) {
    const verse = verses.get(/^(.*): cuvântul lipsă$/.exec(mistake?.q)?.[1]);
    if (!verse) continue;
    const select = [...buildVerseCard(verse).querySelectorAll("select.blank")]
      .find((s) => s.dataset.answer === mistake.c);
    if (!select) continue;
    mistake.q = mistakeQuestion(select).replace(/\s+/g, " ").trim();
    mistake.k = `${mistake.q} | ${mistake.c}`;
    mistake.v = { o: [...select.options].map((o) => o.value).filter(Boolean) };
    changed = true;
    const twin = data.g.find((other) => other !== mistake && other.k === mistake.k && !merged.has(other));
    if (twin) {
      twin.n = (twin.n || 0) + (mistake.n || 0);
      merged.add(mistake);
    }
  }
  if (!changed) return;
  data.g = data.g.filter((mistake) => !merged.has(mistake));
  storeLocal(key, JSON.stringify(data));
}

function checkAnswers() {
  if (!hasReadingCategory() || categorySaving) return;
  if (waitingForProgress()) {
    if (!progressLoading) syncSessionFromCloud();
    return;
  }
  const pageWasCredited = PAGES[page].every(verse => creditedThisCycle.has(verse.ref));
  const selects = [...el.container.querySelectorAll("select.blank")];
  if (selects.some((s) => s.value === "")) {
    selects.filter((s) => s.value === "").forEach((s) => flashWrong(s, false));
    return;
  }

  answersGiven += 1;
  let earned = 0;
  for (const s of selects) {
    const chapter = chapterMetaForRef(s.dataset.ref);
    // statistici locale (shared/statistici.v1.js): secțiunea = capitolul, întrebarea = cuvântul lipsă din verset
    if (window.Statistici) Statistici.log("citim-impreuna", { e: "Citim împreună", s: s.dataset.ref.replace(/:\d+.*$/, ""), ok: s.value === s.dataset.answer, q: mistakeQuestion(s), c: s.dataset.answer, a: s.value, v: { o: [...s.options].map((o) => o.value).filter(Boolean) } });
    Tracker.log({
      user_name: userName || "necunoscut",
      verse_ref: s.dataset.ref,
      answer: s.dataset.answer,
      chosen: s.value,
      correct: s.value === s.dataset.answer,
      cycle,
      epistle_revision: readingEpistleRevision,
      page_index: page,
      page_size: PAGES[page].length,
      ...chapter,
    });
    if (s.value === s.dataset.answer) {
      correctThisCycle.add(s.dataset.ref);
      const span = document.createElement("span");
      span.className = "locked";
      span.textContent = s.dataset.answer;
      s.replaceWith(span);
      if (!creditedThisCycle.has(s.dataset.ref)) earned += POINTS_PER_VERSE;
      creditedThisCycle.add(s.dataset.ref);
    } else {
      hadMistake = true;
      setPageMistake();
      flashWrong(s, true);
    }
  }
  const flushPromise = Tracker.flush();
  flushPromise.then(() => { if (Tracker.needsResync()) return syncSessionFromCloud(); });
  saveCorrectThisCycle();
  if (earned > 0) updateScore(earned);
  pageEarned += earned;

  if (!el.container.querySelector("select.blank")) {
    let bonus = 0;
    if (!hadMistake && !pageWasCredited) {
      bonus = PAGE_CLEAN_BONUS;
      updateScore(bonus);
    }
    solvedThisCycle.add(page);
    clearPageMistake();
    saveSolvedThisCycle();
    // Sărbătoarea de streak pornește din refreshReadingStreak, deci doar când
    // streakul REAL (din evenimente) atinge un multiplu de 7 — nu din diferența
    // dintre scorul local și cel al serverului.
    flushPromise
      .then(() => syncScoreFromServer())
      .then(() => refreshReadingStreak({ afterWrite: true }));
    celebrate(bonus, pageEarned + bonus);
  }
}

function flashWrong(select, reset) {
  select.classList.remove("wrong");
  // forțează reluarea animației de scuturare
  void select.offsetWidth;
  select.classList.add("wrong");
  if (reset) select.value = "";
}

function chapterOfPage(index) {
  return PAGES[index][0].ref.replace(/:\d+$/, "");
}

// Capitolul paginii e terminat când toate paginile lui sunt rezolvate în ciclul curent.
function isChapterSolved(index) {
  const chapter = chapterOfPage(index);
  return PAGES.every((_, i) => chapterOfPage(i) !== chapter || solvedThisCycle.has(i));
}

// Sărbătoarea de lângă robot (shared/robotel.v2.js): steluța cu punctele paginii sau,
// la un capitol terminat, Biblia cu „+1 capitol". Primul capitol din zi are scena de streak
// (steluța zilei), deci nu primește „+1 capitol"; dacă starea streakului nu e încă cunoscută,
// se alege steluța paginii.
function pageCelebration(pagePoints) {
  if (isChapterSolved(page) && readingStreakStatus?.todayCompleted === true) {
    return { icon: "bible", text: "+1 capitol", mare: true };
  }
  return { icon: "star", puncte: pagePoints > 0 ? pagePoints : 0, text: "Pagină completată!" };
}

// „Primii pași”: cine e la primele trei capitole vede cât are de citit azi.
// 0 = nu se arată: a trecut deja de ele (acum sau într-un parcurs anterior)
// ori locul lui nu a venit încă de pe server.
const FIRST_CHAPTERS = 3;
function firstStepsChapter() {
  if (cycle !== 0 || waitingForProgress()) return 0;
  const early = (index) => Number(/^1 Samuel (\d+)$/.exec(chapterOfPage(index))?.[1]) || Infinity;
  if ([...solvedThisCycle].some((index) => PAGES[index] && early(index) > FIRST_CHAPTERS)) return 0;
  return early(page) <= FIRST_CHAPTERS ? early(page) : 0;
}

// Ultima zi de citire (03:00–03:00) în care contul a terminat o pagină pe acest dispozitiv.
const pageDayKey = () => `citim-pagina-zilei:${Auth.getUserId()}`;
function pageDoneToday() {
  return localStorage.getItem(pageDayKey()) === String(readingDayNumber(Date.now()));
}

function buildFirstSteps(chapter) {
  const box = document.createElement("section");
  box.className = "first-steps";
  const title = document.createElement("strong");
  title.textContent = `Capitolul ${chapter} din ${FIRST_CHAPTERS}`;
  const text = document.createElement("p");
  text.textContent = pageDoneToday()
    ? "Pagina de azi e gata. Poți continua cât vrei."
    : "Azi citește o pagină. Durează câteva minute.";
  box.append(title, text);
  return box;
}

function celebrate(bonus, pagePoints = 0) {
  const msg = CHEERS[Math.floor(Math.random() * CHEERS.length)];
  const bonusText = bonus > 0 ? ` (+${bonus} bonus fără greșeli!)` : "";
  el.cheer.innerHTML = `<div class="big">🎉 ${msg}</div><div class="points">Pagină completată${bonusText}</div>`;
  const firstToday = !pageDoneToday();
  storeLocal(pageDayKey(), String(readingDayNumber(Date.now())));
  if (firstToday && firstStepsChapter()) {
    el.container.querySelector(".first-steps")?.remove();
    const done = document.createElement("p");
    done.className = "first-steps";
    done.textContent = `${userName}, pagina de azi e gata! Poți continua sau te poți opri aici. Ne vedem mâine!`;
    el.cheer.appendChild(done);
  }
  el.cheer.hidden = false;
  el.checkBtn.hidden = true;
  // robotul se bucură; sărbătoarea de pe pagină se retrage în fața scenelor de 1000 de puncte și de streak
  const detail = milestonePending || document.querySelector(".sc-overlay, .sd-overlay, .milestone-overlay") ? undefined : pageCelebration(pagePoints);
  document.dispatchEvent(new CustomEvent("robotel:bucurie", { detail }));

  // Cartea e terminată când nu mai rămâne NICIO pagină nerezolvată în ciclu, nu
  // doar când pagina curentă e ultima: progresul reluat (alt dispozitiv,
  // repaginare) poate avea goluri la mijloc, iar completarea ultimei găuri
  // termină ciclul chiar dacă e pagina 120 din 324.
  if (nextUnsolvedPageAfter(page) >= 0) {
    el.nextBtn.hidden = false;
  } else {
    el.nextBtn.hidden = true;
    const owner = Auth.getUserId();
    const completedCycle = cycle;
    const revision = readingEpistleRevision;
    setTimeout(() => {
      if (owner === Auth.getUserId() && cycle === completedCycle && readingEpistleRevision === revision) showFinal();
    }, 1600);
  }
}

// Sărbătoarea se leagă de ziua în care s-a atins pragul de 7, nu de momentul
// verificării paginii: dacă atunci lipsea internetul sau streakul nu se încărcase,
// apare la următoarea deschidere (în aceeași zi de citire sau în următoarea).
function streakMilestone(status) {
  if (!status || status.day == null || status.days < 7) return null;
  const days = status.days - (status.days % 7);
  const lastDay = status.todayCompleted ? status.day : status.day - 1;
  const reachedOn = lastDay - (status.days - days);
  return status.day - reachedOn <= 1 ? { days, reachedOn } : null;
}

function maybeCelebrateStreak(status) {
  const milestone = streakMilestone(status);
  if (!milestone || document.querySelector(".sc-overlay")) return;
  const key = `citim-streak-celebrated:${Auth.getUserId()}`;
  try {
    if (localStorage.getItem(key) === String(milestone.reachedOn)) return;
    localStorage.setItem(key, String(milestone.reachedOn));
  } catch {
    // Fără stocare locală, sărbătoarea se poate repeta; mai bine decât deloc.
  }
  showStreakCelebration(milestone);
  return true;
}

// Orice scenă de streak înlocuiește sărbătoarea paginii; cea de 7 zile le înlocuiește
// și pe cele de 1000 de puncte și de zi completată.
function closeStreakCelebration() {
  document.querySelectorAll(".sc-overlay, .sd-overlay").forEach((node) => node.remove());
}

// Scena de 7 zile: flacăra se aprinde peste Biblie, numărul crește, cele 7 zile
// se bifează pe rând, apoi apar mesajul, versetul și bonusul.
function showStreakCelebration({ days, reachedOn }) {
  closeStreakCelebration();
  document.querySelectorAll(".milestone-overlay").forEach((node) => node.remove());
  const WEEKDAYS = ["Du", "Lu", "Ma", "Mi", "Jo", "Vi", "Sâ"];
  const dots = Array.from({ length: 7 }, (_, i) => {
    // numărul zilei e numărat de la 1970-01-01 UTC, deci ziua săptămânii se citește în UTC
    const label = WEEKDAYS[new Date((reachedOn - 6 + i) * 86400000).getUTCDay()];
    return `<span class="sc-day" style="--i:${i}"><b>${label}</b><i aria-hidden="true">✓</i></span>`;
  }).join("");
  const verse = STREAK_VERSE;
  const overlay = document.createElement("div");
  overlay.className = "sc-overlay";
  overlay.innerHTML = `
    <img class="sc-bg" src="media/bible-book.webp?v=1" alt="" />
    <section class="sc-scene" role="dialog" aria-modal="true" aria-labelledby="sc-title">
      <div class="sc-flame" aria-hidden="true">
        <svg viewBox="0 0 120 150">
          <defs>
            <linearGradient id="sc-flame-out" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#ffd23f" /><stop offset="0.5" stop-color="#ff9a1f" /><stop offset="1" stop-color="#f0541a" />
            </linearGradient>
            <linearGradient id="sc-flame-in" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#fff6c8" /><stop offset="1" stop-color="#ffc13a" />
            </linearGradient>
          </defs>
          <path class="sc-flame-body" d="M62 6C66 34 98 52 98 92c0 30-17 50-38 50S22 122 22 92c0-18 8-30 17-40 2 12 8 20 14 22C48 50 52 26 62 6Z" />
          <path class="sc-flame-core" d="M60 78c3 14 20 24 20 44 0 14-9 22-20 22s-20-8-20-22c0-10 6-16 10-24 2 6 5 9 8 9 0-10 1-20 2-29Z" />
        </svg>
        <span class="sc-spark" style="--x:-34px;--d:0s"></span>
        <span class="sc-spark" style="--x:6px;--d:0.7s"></span>
        <span class="sc-spark" style="--x:38px;--d:1.3s"></span>
      </div>
      <p class="sc-number"><span class="sc-count" role="img" aria-label="${days} zile la rând">0</span></p>
      <p class="sc-unit">zile la rând</p>
      <div class="sc-days" aria-hidden="true">${dots}</div>
      <h2 id="sc-title">Felicitări pentru perseverență în citirea Cuvântului!</h2>
      <p class="sc-verse">„${verse.text}”</p>
      <p class="sc-ref">${verse.ref}</p>
      <p class="sc-bonus">+2.000 puncte</p>
      <button class="btn primary sc-continue" type="button">Continuă →</button>
    </section>`;
  overlay.querySelector("button").addEventListener("click", () => overlay.remove());
  document.body.appendChild(overlay);
  document.dispatchEvent(new CustomEvent("robotel:bucurie"));

  const counter = overlay.querySelector(".sc-count");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    counter.textContent = String(days);
    return;
  }
  // numărul crește după ce flacăra s-a aprins (aceeași întârziere ca în CSS)
  setTimeout(() => {
    const began = performance.now();
    const tick = (now) => {
      const part = Math.min(1, Math.max(0, (now - began) / 1300));
      counter.textContent = String(Math.round(days * (1 - (1 - part) ** 3)));
      if (part < 1 && overlay.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, 900);
}

// Animația zilnică: apare o singură dată pe zi, când se termină primul capitol al
// zilei. Flacăra gri se aprinde, numărul crește cu 1 și ziua de azi se bifează
// în rândul ultimelor 7 zile. În ziua în care vine scena de 7 zile, aceasta o înlocuiește.
function maybeShowDailyStreak(status, { skip = false } = {}) {
  if (!status?.todayCompleted || status.day == null) return;
  const key = `citim-streak-day:${Auth.getUserId()}`;
  try {
    if (localStorage.getItem(key) === String(status.day)) return;
    localStorage.setItem(key, String(status.day));
  } catch {
    // Fără stocare locală, animația se poate repeta; mai bine decât deloc.
  }
  if (skip || document.querySelector(".sc-overlay, .sd-overlay")) return;
  showDailyStreak(status);
}

// Poziția zilei de azi în săptămâna curentă spre bonusul de 7 zile (1–7).
function dailyStreakPosition(days) {
  return ((Math.max(1, days) - 1) % 7) + 1;
}

function showDailyStreak({ days, day }) {
  closeStreakCelebration();
  const WEEKDAYS = ["Du", "Lu", "Ma", "Mi", "Jo", "Vi", "Sâ"];
  const position = dailyStreakPosition(days);
  const start = day - (position - 1);
  const dots = Array.from({ length: 7 }, (_, i) => {
    const d = start + i;
    const state = i < position - 1 ? " is-done" : i === position - 1 ? " is-today" : " is-future";
    const label = WEEKDAYS[new Date(d * 86400000).getUTCDay()];
    return `<span class="sd-day${state}"><b>${label}</b><i aria-hidden="true">✓</i></span>`;
  }).join("");
  const message = "Menține flacăra aprinsă în fiecare zi!";
  const overlay = document.createElement("div");
  overlay.className = "sd-overlay";
  overlay.innerHTML = `
    <svg class="sd-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <linearGradient id="sd-out" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd23f" /><stop offset="0.5" stop-color="#ff9a1f" /><stop offset="1" stop-color="#f0541a" /></linearGradient>
        <linearGradient id="sd-in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c8" /><stop offset="1" stop-color="#ffc13a" /></linearGradient>
      </defs>
    </svg>
    <div class="sd-glow" aria-hidden="true"></div>
    <div class="sd-shadow" aria-hidden="true"></div>
    <div class="sd-ring" aria-hidden="true"></div>
    <div class="sd-hero" aria-hidden="true">
      <svg viewBox="0 0 120 150"><path fill="url(#sd-out)" d="M62 6C66 34 98 52 98 92c0 30-17 50-38 50S22 122 22 92c0-18 8-30 17-40 2 12 8 20 14 22C48 50 52 26 62 6Z" /><path fill="url(#sd-in)" d="M60 78c3 14 20 24 20 44 0 14-9 22-20 22s-20-8-20-22c0-10 6-16 10-24 2 6 5 9 8 9 0-10 1-20 2-29Z" /></svg>
    </div>
    <div class="sd-burst" aria-hidden="true"><span class="sd-trail" style="--x:-46px;--d:0s"></span><span class="sd-trail" style="--x:-20px;--d:0.06s"></span><span class="sd-trail" style="--x:6px;--d:0.02s"></span><span class="sd-trail" style="--x:30px;--d:0.09s"></span><span class="sd-trail" style="--x:52px;--d:0.04s"></span><span class="sd-pop" style="--a:-80deg"></span><span class="sd-pop" style="--a:-48deg"></span><span class="sd-pop" style="--a:-16deg"></span><span class="sd-pop" style="--a:16deg"></span><span class="sd-pop" style="--a:48deg"></span><span class="sd-pop" style="--a:80deg"></span></div>
    <section class="sd-card" role="dialog" aria-modal="true" aria-label="Streak: ${days} ${days === 1 ? "zi" : "zile"} la rând">
      <div class="sd-flame" aria-hidden="true">
        <svg viewBox="0 0 120 150">
          <path fill="url(#sd-out)" d="M62 6C66 34 98 52 98 92c0 30-17 50-38 50S22 122 22 92c0-18 8-30 17-40 2 12 8 20 14 22C48 50 52 26 62 6Z" />
          <path fill="url(#sd-in)" d="M60 78c3 14 20 24 20 44 0 14-9 22-20 22s-20-8-20-22c0-10 6-16 10-24 2 6 5 9 8 9 0-10 1-20 2-29Z" />
        </svg>
        <span class="sd-spark" style="--x:-30px;--d:0s"></span>
        <span class="sd-spark" style="--x:4px;--d:0.5s"></span>
        <span class="sd-spark" style="--x:34px;--d:1s"></span>
      </div>
      <p class="sd-number"><span class="sd-count">${Math.max(0, days - 1)}</span></p>
      <p class="sd-unit">${days === 1 ? "zi" : "zile"} la rând</p>
      <div class="sd-week">
        <div class="sd-days" aria-hidden="true">${dots}</div>
        <p class="sd-msg">${message}</p>
      </div>
      <button class="btn primary sd-continue" type="button">Continuă →</button>
    </section>`;
  overlay.querySelector("button").addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
  document.dispatchEvent(new CustomEvent("robotel:bucurie"));

  const counter = overlay.querySelector(".sd-count");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    counter.textContent = String(days);
    return;
  }
  landFlameInCard(overlay);
  // numărul crește cu 1 când imaginea a apărut (aceeași întârziere ca în CSS)
  setTimeout(() => {
    if (!overlay.isConnected) return;
    counter.textContent = String(days);
    counter.classList.add("is-bumped");
  }, 3800);
}

// La final, flacăra mare zboară exact în locul flăcării de deasupra numărului:
// calculează deplasarea și scara pentru ultimul cadru al animației sd-hero.
function landFlameInCard(overlay) {
  const hero = overlay.querySelector(".sd-hero");
  const target = overlay.querySelector(".sd-flame svg");
  if (!hero || !target) return;
  const box = overlay.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const w = hero.offsetWidth, h = hero.offsetHeight;
  const fromX = hero.offsetLeft + w * 0.5, fromY = hero.offsetTop + h * 0.94;
  const toX = to.left - box.left + to.width * 0.5, toY = to.top - box.top + to.height * 0.94;
  hero.style.setProperty("--to-x", `${toX - fromX}px`);
  hero.style.setProperty("--to-y", `${toY - fromY}px`);
  hero.style.setProperty("--to-s", String(to.width / w));
}

// „1 Samuel 17”, sau "" dacă nu a citit încă nimic ori locul nu a venit de pe server.
function resumeChapter() {
  if (!PAGES[page] || waitingForProgress() || (cycle === 0 && !solvedThisCycle.size && !correctThisCycle.size)) return "";
  return nextUnsolvedPageAfter(page) < 0 ? "" : chapterOfPage(page);
}

function showWelcomeMessage(name, isNew = false) {
  const place = isNew ? "" : resumeChapter();
  const overlay = document.createElement("div");
  overlay.className = "welcome-overlay";
  overlay.innerHTML = `
    <section class="welcome-modal" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div class="welcome-body">
        <h2 id="welcome-title">Bine ai ${isNew ? "venit" : "revenit"}, ${escapeHtml(name)}!</h2>
        <p>${isNew ? "Alege cuvântul care lipsește." : `${place ? `<b>Ai rămas la ${escapeHtml(place)}.</b><br>` : ""}Domnul să te binecuvânteze!`}</p>
        <button class="btn primary" type="button">${isNew ? "Începe" : "Continuă"}</button>
      </div>
    </section>`;
  overlay.querySelector("button").addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
}

// Următoarea pagină încă nerezolvată în ciclul curent, căutând înainte de la
// `from` și apoi de la începutul cărții. -1 = toate paginile sunt rezolvate.
function nextUnsolvedPageAfter(from) {
  for (let p = from + 1; p < totalPages; p++) {
    if (!solvedThisCycle.has(p)) return p;
  }
  for (let p = 0; p <= from && p < totalPages; p++) {
    if (!solvedThisCycle.has(p)) return p;
  }
  return -1;
}

function nextPage() {
  if (!hasReadingCategory() || categorySaving || !solvedThisCycle.has(page)) return;
  const target = nextUnsolvedPageAfter(page);
  if (target < 0) {
    showFinal();
    return;
  }
  const skipped = target > page ? target - page - 1 : 0;
  page = target;
  save();
  renderPage();
  if (skipped > 0) {
    el.cheer.innerHTML = `<div class="points">Am sărit peste ${skipped} ${skipped === 1 ? "pagină deja citită" : "pagini deja citite"} în acest parcurs.</div>`;
    el.cheer.hidden = false;
  }
}

function showFinal() {
  if (!hasReadingCategory() || categorySaving) return;
  // Ultima pagină rezolvată nu dovedește că toate paginile anterioare au
  // fost salvate (ex. progres venit de pe alt dispozitiv, cu goluri).
  const missingPage = firstUnsolvedPage(solvedThisCycle);
  if (missingPage >= 0) {
    page = missingPage;
    save();
    renderPage();
    return;
  }
  // A terminat toată cartea → ciclu nou. De acum versetele reluate aduc din nou
  // puncte (alt ciclu), dar în cadrul aceluiași ciclu reluarea nu adaugă nimic.
  cycle += 1;
  solvedThisCycle = new Set();
  correctThisCycle = new Set();
  creditedThisCycle = new Set();
  page = 0;
  save();
  saveSolvedThisCycle();

  el.progress.textContent = "";
  el.cheer.hidden = true;
  el.checkBtn.hidden = true;
  el.nextBtn.hidden = true;
  el.container.innerHTML = "";

  const div = document.createElement("div");
  div.className = "final card";
  div.innerHTML = `
    <div class="trophy">${icon("trophy")}</div>
    <h2>Ai terminat toate cele trei cărți!</h2>
    <p>Următorul parcurs începe din nou cu 1 Samuel.</p>
    <p>Punctaj total: <strong>${icon("star")} ${score}</strong></p>
  `;
  const restart = document.createElement("button");
  restart.className = "btn secondary";
  restart.style.marginTop = "16px";
  restart.textContent = "Reia de la început";
  restart.addEventListener("click", () => {
    page = 0;
    save();
    renderPage();
  });
  div.appendChild(restart);
  el.container.appendChild(div);
}

/* --- Utilizator: autentificare prin Supabase Auth --- */
function updateUserChip() {
  if (passwordFormOwner && passwordFormOwner !== Auth.getUserId()) resetPasswordForm();
  const name = Auth.currentUser();
  el.userName.textContent = name || "Conectează-te";
  if (window.RobotelNume) window.RobotelNume(name); // titlul ferestrei robotului: „Salut [nume]!”
  el.logoutBtn.hidden = !name;
  renderScore();
  if (!name) {
    categoryReady = false;
    readingProfile = null;
    categoryOwnerId = null;
    el.categoryModal.hidden = true;
    renderPage();
    closeStreakCelebration();
    readingStreakDays = null;
    renderReadingStreak();
  }
}

// Versiunea aplicației = parametrul ?v= al scriptului încărcat efectiv (nu o
// valoare scrisă de mână), deci o captură de ecran arată exact ce rulează pe
// dispozitivul respectiv, fără consolă.
function appVersionText() {
  const src = document.querySelector('script[src*="js/app.js"]')?.getAttribute("src") || "";
  const version = /[?&]v=(\d+)/.exec(src)?.[1] || "?";
  const streak = Auth.isLoggedIn() && el.streakCaption?.textContent?.trim();
  return `Versiune aplicație: v${version}${streak ? ` · Streak: ${streak}` : ""}`;
}

function showAuthModal() {
  resetPasswordForm();
  if (el.passwordSuccess) el.passwordSuccess.hidden = true;
  el.appVersion.textContent = appVersionText();
  el.authModal.hidden = false;
  if (Auth.isLoggedIn()) {
    el.authLogged.hidden = false;
    el.authForm.hidden = true;
    el.authUsernameDisplay.textContent = Auth.currentUser();
    // Profilul aparține contului din categoryOwnerId; după o schimbare de cont
    // nu afișăm categoria celuilalt cont cât timp a noului nu s-a încărcat.
    const ownProfile = categoryOwnerId === Auth.getUserId() ? readingProfile : null;
    el.accountCategory.textContent = ReadingPath.getCategory(ownProfile?.category_id)?.label || "Categoria nu este aleasă";
  } else {
    el.authLogged.hidden = true;
    el.authForm.hidden = false;
    setRegisterMode(false);
    el.loginUsername.focus();
  }
}

// Un singur formular: categoria și explicațiile ei apar doar când se creează un cont.
function setRegisterMode(on) {
  el.registerFields.hidden = !on;
  el.authIntro.textContent = on
    ? "Alege un nume, o parolă și categoria ta."
    : "Conectează-te ca să-ți salvezi rezultatul și să apari în clasament.";
  el.loginPassword.autocomplete = on ? "new-password" : "current-password";
  el.loginBtn.textContent = on ? "Am deja cont" : "Intră în cont";
  for (const [btn, primary] of [[el.loginBtn, !on], [el.registerBtn, on]]) {
    btn.classList.toggle("primary", primary);
    btn.classList.toggle("secondary", !primary);
  }
  el.loginError.hidden = true;
}

function hideAuthModal() {
  resetPasswordForm();
  el.authModal.hidden = true;
}

function setAuthError(el2, msg) {
  el2.textContent = msg;
  el2.hidden = false;
}

let passwordSaving = false;
let passwordFormOwner = null;

function resetPasswordForm() {
  passwordFormOwner = null;
  if (!el.passwordForm) return;
  el.passwordForm.reset();
  el.passwordForm.hidden = true;
  el.passwordError.hidden = true;
  el.changePasswordBtn.setAttribute("aria-expanded", "false");
}

function showPasswordForm() {
  if (!Auth.isLoggedIn() || passwordSaving) return;
  resetPasswordForm();
  el.passwordSuccess.hidden = true;
  passwordFormOwner = Auth.getUserId();
  el.passwordForm.hidden = false;
  el.changePasswordBtn.setAttribute("aria-expanded", "true");
  el.currentPassword.focus();
}

async function handlePasswordChange(event) {
  event.preventDefault();
  if (passwordSaving || passwordFormOwner !== Auth.getUserId()) return;
  const owner = passwordFormOwner;
  passwordSaving = true;
  el.passwordError.hidden = true;
  el.passwordSaveBtn.disabled = true;
  el.passwordSaveBtn.textContent = "Se salvează…";
  try {
    await Auth.changePassword(el.currentPassword.value, el.newPassword.value, el.confirmPassword.value);
    if (Auth.getUserId() && Auth.getUserId() !== owner) return;
    userName = Auth.currentUser() || "";
    updateUserChip();
    showAuthModal();
    el.passwordSuccess.textContent = "Parola a fost schimbată. Intră din nou în cont cu parola nouă.";
    el.passwordSuccess.hidden = false;
    el.loginPassword.value = "";
    el.loginPassword.focus();
  } catch (error) {
    if (passwordFormOwner === owner && Auth.getUserId() === owner) setAuthError(el.passwordError, error.message);
  } finally {
    passwordSaving = false;
    el.passwordSaveBtn.disabled = false;
    el.passwordSaveBtn.textContent = "Salvează parola";
  }
}

async function handleLogin() {
  if (!el.registerFields.hidden) { setRegisterMode(false); return; }
  const username = el.loginUsername.value.trim();
  const password = el.loginPassword.value;
  if (!username || !password) { setAuthError(el.loginError, "Completează ambele câmpuri."); return; }
  el.loginBtn.disabled = true;
  el.loginBtn.textContent = "Se verifică…";
  try {
    userName = await Auth.signIn(username, password);
    hideAuthModal();
    updateUserChip();
    el.loginPassword.value = "";
    await syncSessionFromCloud();
    if (hasReadingCategory()) showWelcomeMessage(userName);
  } catch (err) {
    setAuthError(el.loginError, err.message);
  } finally {
    el.loginBtn.disabled = false;
    el.loginBtn.textContent = "Intră în cont";
  }
}

async function handleRegister() {
  if (el.registerFields.hidden) { setRegisterMode(true); return; }
  const username = el.loginUsername.value.trim();
  const password = el.loginPassword.value;
  const category = el.registerCategory.value;
  if (!username || !password) { setAuthError(el.loginError, "Completează ambele câmpuri."); return; }
  if (!ReadingPath.getCategory(category)) { setAuthError(el.loginError, "Alege categoria de vârstă pentru contul nou."); return; }
  el.registerBtn.disabled = true;
  el.registerBtn.textContent = "Se creează…";
  try {
    userName = await Auth.signUp(username, password, category);
    guardAgainstAccountSwitch();
    const owner = Auth.getUserId();
    // Evenimentul de autentificare pornește deja o sincronizare; fără acest
    // semnal ea poate citi profilul înainte să se salveze categoria, poate
    // vedea „fără categorie" și poate deschide fereastra de categorie, pe care
    // sincronizarea de mai jos (aceeași promisiune) nu o mai închide.
    categorySaving = true;
    try {
      const profile = await Tracker.saveCategory(category);
      if (owner === Auth.getUserId()) applyReadingProfile(profile, owner);
    } catch {
      if (owner === Auth.getUserId()) {
        hideAuthModal();
        openCategoryModal();
        el.readingCategory.value = category;
        setAuthError(el.categoryError, "Contul a fost creat. Categoria nu a putut fi confirmată. Apasă Salvează categoria pentru a reîncerca.");
      }
    } finally {
      categorySaving = false;
    }
    hideAuthModal();
    updateUserChip();
    el.loginPassword.value = "";
    await syncSessionFromCloud();
    if (hasReadingCategory()) showWelcomeMessage(userName, true);
  } catch (err) {
    setAuthError(el.loginError, err.message);
  } finally {
    el.registerBtn.disabled = false;
    el.registerBtn.textContent = "Creează cont";
  }
}

async function handleLogout() {
  await Auth.signOut();
  userName = "";
  updateUserChip();
  hideAuthModal();
  showAuthModal();
}

// Calculează unde a rămas utilizatorul, din evenimentele lui din Supabase, DOAR
// pentru ciclul curent (evenimentele din cicluri anterioare nu contează la
// progres): prima pagină incompletă, inclusiv golurile dinaintea ultimei
// pagini atinse. Întoarce -1 dacă nu are activitate în corpusul curent.
function firstUnsolvedPage(solvedPages) {
  for (let p = 0; p < totalPages; p++) {
    if (!solvedPages.has(p)) return p;
  }
  return -1;
}

function resumePageFromEvents(events, curCycle) {
  const hasActivity = events.some((e) =>
    (e.cycle == null ? 0 : e.cycle) === curCycle && isCurrentPathEvent(e)
  );
  if (!hasActivity) return -1;
  const missingPage = firstUnsolvedPage(computeSolvedPagesForCycle(events, curCycle));
  return missingPage >= 0 ? missingPage : totalPages - 1;
}

// Pagini complet rezolvate corect în ciclul dat, calculate din evenimentele
// cloud — sincronizează restricția „nu poți relua o pagină" și pe alt
// dispozitiv, nu doar pe cel pe care a rezolvat-o inițial.
function computeSolvedPagesForCycle(events, curCycle) {
  const correctByPage = new Map();
  for (const e of events) {
    if (!e.correct || !isCurrentPathEvent(e)) continue;
    if ((e.cycle == null ? 0 : e.cycle) !== curCycle) continue;
    const p = REF_PAGE.get(e.verse_ref);
    if (p == null) continue;
    if (!correctByPage.has(p)) correctByPage.set(p, new Set());
    correctByPage.get(p).add(e.verse_ref);
  }
  const solved = new Set();
  for (const [p, refs] of correctByPage) {
    const pageRefs = PAGES[p].map((v) => v.ref);
    if (pageRefs.every((ref) => refs.has(ref))) solved.add(p);
  }
  return solved;
}

function pageHadMistakeBeforeCompletion(events, targetPage, curCycle) {
  const pageRefs = (PAGES[targetPage] || []).map((v) => v.ref);
  const pageEvents = events
    .filter((e) => (e.cycle == null ? 0 : e.cycle) === curCycle && isCurrentPathEvent(e) && REF_PAGE.get(e.verse_ref) === targetPage)
    .sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));
  const solved = new Set();
  for (const e of pageEvents) {
    if (!e.correct) return true;
    solved.add(e.verse_ref);
    if (pageRefs.every((ref) => solved.has(ref))) return false;
  }
  return false;
}

// Ce arată pagina de citire: pagina, parcursul și versetele deja rezolvate.
function readingView() {
  return JSON.stringify([page, cycle, (PAGES[page] || []).map((v) => correctThisCycle.has(v.ref))]);
}

// Aduce progresul de pe orice dispozitiv. Nu rulează dacă o cerere e deja în
// curs (progressSynced=true) — syncSessionFromCloud, mai jos, controlează
// când și de câte ori se reîncearcă.
let progressSynced = false;
async function syncProgressFromCloud(early) {
  if (progressSynced || !Tracker.enabled || !userName || !hasReadingCategory()) return;
  progressSynced = true;
  const requestedOwner = Auth.getUserId();
  try {
    await Tracker.flush();
    const rejected = Tracker.takeUnseenRejections();
    if (rejected > 0) {
      showSyncNotice(`${rejected} ${rejected === 1 ? "răspuns vechi nu a mai putut fi salvat" : "răspunsuri vechi nu au mai putut fi salvate"}: progresul tău se schimbase între timp (categorie, parcurs sau pagină, de exemplu pe alt dispozitiv). Au rămas păstrate pe acest dispozitiv, iar progresul a fost reîncărcat de pe server.`);
    }
    // Nu înlocuim progresul local cu o copie cloud incompletă cât timp există
    // răspunsuri ale contului care încă așteaptă trimiterea.
    if (Tracker.hasPendingEvents()) throw new Error("Progress upload pending");
    // Serverul trimite parcursul curent pe scurt. Dacă nu poate (funcție lipsă
    // sau eroare), se descarcă răspunsurile din ciclul curent, ca înainte.
    // Poziția cerută odată cu profilul e bună doar dacă de atunci nu s-a răspuns
    // și nu a plecat nimic.
    const earlyValid = early && early.answers === answersGiven && early.sends === Tracker.sends();
    const answersBefore = answersGiven;
    const position = await (earlyValid ? early.position : Tracker.fetchReadingPosition());
    if (requestedOwner !== Auth.getUserId()) return;
    const serverCycle = position ? position.cycle : await Tracker.fetchOwnCycle();
    if (requestedOwner !== Auth.getUserId()) return;
    const events = position ? position.events : await Tracker.fetchUserEvents(userName, serverCycle);
    if (requestedOwner !== Auth.getUserId()) return;
    refreshReadingStreak();

    // Sincronizează ciclul curent de pe orice dispozitiv, folosind ciclul
    // autoritativ de pe server (scores.current_cycle). Doar evenimentele nu sunt de-ajuns —
    // dacă serverul a avansat ciclul (ex. printr-un recalcul manual) dar încă
    // nu există niciun eveniment nou ștampilat cu noua valoare, clientul ar
    // rămâne orb la avans și ar recalcula etern pe baza ciclului vechi.
    let cloudCycle = 0;
    for (const e of events) {
      const c = e.cycle == null ? 0 : e.cycle;
      if (c > cloudCycle) cloudCycle = c;
    }
    // Un final afișat prematur poate lăsa ciclul LOCAL înaintea serverului.
    // După trimiterea cozii, serverul decide; altfel golurile nu se mai repară.
    const newCycle = Math.max(cloudCycle, serverCycle ?? cycle);

    // Nu calculam scorul din evenimente in browser: totalul serverului include
    // baseline-ul si bonusurile, deci ramane identic cu cel din clasament.
    // Triggerul din Supabase îl actualizează la fiecare răspuns trimis, deci îl
    // cerem din nou doar dacă a plecat ceva după ultima citire.
    if (scoreReadAt !== Tracker.sends()) await syncScoreFromServer();
    if (requestedOwner !== Auth.getUserId()) return;
    // Un răspuns dat între timp nu e în copia primită: o cerem din nou.
    if (answersGiven !== answersBefore) throw new Error("Answered during sync");
    const viewBefore = readingView();
    const cycleChanged = newCycle !== cycle;
    cycle = newCycle;

    // Paginile deja terminate în ciclul curent, calculate din cloud — astfel
    // restricția „nu poți relua o pagină" ține și dacă schimbă dispozitivul.
    solvedThisCycle = computeSolvedPagesForCycle(events, cycle);
    creditedThisCycle = new Set(events
      .filter((e) => e.correct && (e.cycle == null ? 0 : e.cycle) === cycle)
      .map((e) => e.verse_ref));
    correctThisCycle = new Set(events
      .filter((e) => e.correct && (e.cycle == null ? 0 : e.cycle) === cycle && isCurrentPathEvent(e))
      .map((e) => e.verse_ref));
    saveSolvedThisCycle();

    // Pagina o stabilește serverul, după aceeași regulă cu care acceptă răspunsurile.
    const resume = REF_PAGE.get(position?.next_ref) ?? resumePageFromEvents(events, cycle);
    if (resume >= 0) {
      page = resume;
    } else if (cycleChanged) {
      // Ciclul a avansat pe server, dar încă nu există niciun eveniment nou
      // pentru el — reluarea nu are din ce ghici pagina, dar tot trebuie să
      // pornească de la începutul noului ciclu, nu să rămână pe ecranul de
      // final al ciclului vechi.
      page = 0;
    }
    hadMistake = pageHadMistakeBeforeCompletion(events, page, cycle);
    if (hadMistake) setPageMistake();
    else clearPageMistake();
    save();
    storeLocal(STORAGE_SYNCED, requestedOwner);
    const behind = Tracker.needsResync();
    Tracker.resyncDone();
    // Redesenăm doar dacă s-a schimbat ceva: altfel s-ar pierde cuvintele alese.
    if (readingScreen && readingView() !== viewBefore) {
      renderPage();
      // Mesajul despre răspunsurile refuzate, dacă există, spune deja asta.
      if (behind && rejected === 0) showSyncNotice("Progresul din contul tău era altul decât pe acest telefon. Te-am dus la pagina la care ai rămas.");
    }
  } catch {
    // offline sau eroare — rămâne scorul/progresul local, se reîncearcă la login
    progressSynced = false;
  }
}

// Sincronizarea completă (scor + pagină) pentru începutul unei sesiuni — login,
// înregistrare, restaurare de sesiune la reîncărcare, sau revenirea pe tab.
// syncProgressFromCloud() lasă progressSynced=true doar dacă a reușit efectiv
// (vezi try/catch de mai jos), deci reîncercăm de câteva ori la eșec — altfel
// un singur blip de rețea chiar în momentul intrării lasă pagina blocată pe
// starea locală veche, nesincronizată cu ce s-a citit pe alt dispozitiv.
async function syncSessionFromCloud() {
  const owner = Auth.getUserId();
  if (!owner || categorySaving) return;
  if (sessionSyncPromise && sessionSyncOwner === owner) return sessionSyncPromise;
  sessionSyncOwner = owner;
  progressLoading = true;
  progressWaitOver = false;
  updateCheckButton();
  const pending = (async () => {
    guardAgainstAccountSwitch();
    // Punctajul, categoria și poziția se cer împreună, nu pe rând. Cu răspunsuri
    // netrimise, poziția se cere abia după trimiterea lor.
    let early = null;
    if (!Tracker.hasPendingEvents()) {
      early = { answers: answersGiven, sends: Tracker.sends(), position: Tracker.fetchReadingPosition() };
      early.position.catch(() => {}); // eroarea se tratează unde se folosește poziția
    }
    // Punctajul aparține contului și se citește inclusiv înainte de alegerea categoriei.
    const [, hasProfile] = await Promise.all([syncScoreFromServer(), loadReadingProfile(owner)]);
    if (!hasProfile || owner !== Auth.getUserId()) return;
    el.categoryModal.hidden = true;
    hideAuthModal();
    for (let attempt = 0; attempt < 3; attempt++) {
      progressSynced = false;
      await syncProgressFromCloud(early);
      early = null; // la reîncercare se cere una nouă
      if (owner !== Auth.getUserId() || progressSynced) return;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  })();
  sessionSyncPromise = pending;
  const waitTimer = setTimeout(() => {
    if (sessionSyncPromise !== pending) return;
    progressWaitOver = true;
    updateCheckButton();
  }, PROGRESS_WAIT_MS);
  try { await pending; }
  finally {
    clearTimeout(waitTimer);
    if (sessionSyncPromise === pending) {
      sessionSyncPromise = null;
      progressLoading = false;
      updateCheckButton();
    }
  }
}

/* --- Ecran de statistici (agregate din evenimentele Supabase) --- */
async function renderStats() {
  if (!Auth.isLoggedIn()) {
    showAuthModal();
    return;
  }
  await syncProgressFromCloud();
  readingScreen = false;
  el.progress.textContent = "Statistici";
  el.cheer.hidden = true;
  el.checkBtn.hidden = true;
  el.nextBtn.hidden = true;
  el.container.innerHTML = "";

  const wrap = document.createElement("section");
  wrap.className = "card stats";
  el.container.appendChild(wrap);

  const back = document.createElement("button");
  back.className = "btn secondary";
  back.textContent = "← Înapoi la citire";
  back.addEventListener("click", renderPage);
  el.container.appendChild(back);

  if (!Tracker.enabled) {
    wrap.innerHTML = "<p>Statisticile nu sunt configurate încă.</p>";
    return;
  }

  wrap.innerHTML = "<p>Se încarcă…</p>";
  try {
    // Clasamentul vine din tabelul agregat `scores` (un rând/utilizator).
    const scores = await Tracker.fetchScores();
    if (scores.length === 0) {
      wrap.innerHTML = "<p>Clasamentul nu este disponibil momentan. Încearcă din nou mai târziu.</p>";
      return;
    }
    renderStatsFromScores(wrap, scores);
    // Clasamentul e citit chiar acum: dacă steluța arată altceva (s-a citit pe alt
    // telefon), cerem din nou punctajul. syncProgressFromCloud îl sare când de pe
    // acest telefon n-a plecat nimic.
    const me = Auth.getUserId();
    const mine = me && scores.find((s) => s.user_id === me);
    if (mine && Number(mine.points) !== score) syncScoreFromServer();
  } catch {
    wrap.innerHTML = "<p>Statisticile au nevoie de internet. Încearcă din nou mai târziu.</p>";
  }
}

// Numele din clasament trece prin același normalizator ca la înregistrare,
// ca varianta veche scrisă cu literă mică să arate la fel. Implementarea
// locală anterioară folosea /\w/ — doar ASCII, deci „Ștefan” devenea „ȘTefan”.
function displayName(n) {
  if (typeof Auth !== "undefined" && Auth.normalizeUsername) return Auth.normalizeUsername(n);
  return String(n || "");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

// Clasament din tabelul agregat `scores` (un rând/utilizator).
function renderStatsFromScores(wrap, scores) {
  // Fiecare rând din `scores` e deja unic per user_id (upsert în
  // recalculate_score_for_user) — nu se mai fuzionează după nume normalizat,
  // ca să nu se amestece conturi diferite care întâmplător au același nume
  // afișat (ex. sergiu@citim.app și sergiu@test.com, ambele "Sergiu").
  const myUserId = typeof Auth !== "undefined" && Auth.getUserId ? Auth.getUserId() : null;
  const ranking = scores
    .map((s) => ({ userId: s.user_id || null, name: displayName(s.user_name), points: s.points || 0, today: Number(s.points_today) || 0 }))
    .sort((a, b) => b.points - a.points);

  wrap.innerHTML = "";

  const board = document.createElement("div");
  board.className = "leaderboard";
  board.innerHTML = `<h3>${icon("trophy")} Clasament</h3>`;
  ranking.filter((entry) => entry.points > 0).forEach((entry, i) => {
    const row = document.createElement("div");
    // Rândul propriu se identifică după user_id când e disponibil (precis,
    // distinge conturi cu același nume); dacă RPC-ul e neactualizat și nu
    // trimite user_id, recade pe potrivirea după nume (comportamentul vechi).
    const isMe = entry.userId ? entry.userId === myUserId : entry.name === userName;
    row.className = "leaderboard-row" + (isMe ? " me" : "");
    row.innerHTML = `<span class="rank">${i + 1}</span><span class="who">${escapeHtml(entry.name)}</span><span class="today" title="Puncte făcute azi">${entry.today > 0 ? "+" + entry.today + " azi" : ""}</span><span class="pts">${entry.points} pct</span>`;
    board.appendChild(row);
  });
  wrap.appendChild(board);
}

// Pagina de întrebări; butonul apare doar de la 50.000 de puncte.
function renderCards(opts) {
  if (!Flashcards.isUnlocked(score)) return;
  readingScreen = false;
  el.bookTitle.textContent = "";   // pagina e compactă: întrebarea și variantele încap pe ecranul telefonului
  el.progress.textContent = "";
  el.cheer.hidden = true;
  el.checkBtn.hidden = true;
  el.nextBtn.hidden = true;
  el.container.innerHTML = "";
  Flashcards.render(el.container, opts);
  const back = document.createElement("button");
  back.className = "btn secondary";
  back.textContent = "← Înapoi la citire";
  back.addEventListener("click", renderPage);
  el.container.appendChild(back);
}

/* --- Inițializare --- */
el.checkBtn.addEventListener("click", checkAnswers);
el.nextBtn.addEventListener("click", nextPage);
el.statsBtn.addEventListener("click", renderStats);
el.readBtn.addEventListener("click", renderPage);
el.cardsBtn.addEventListener("click", () => renderCards());
document.addEventListener("citim:intrebari-trimise", () => syncScoreFromServer());
el.streakBtn.addEventListener("click", openStreakModal);
el.streakCloseBtn.addEventListener("click", closeStreakModal);
el.streakModal.addEventListener("click", (e) => { if (e.target === el.streakModal) closeStreakModal(); });
el.streakPrev.addEventListener("click", () => shiftStreakMonth(-1));
el.streakNext.addEventListener("click", () => shiftStreakMonth(1));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !el.streakModal.hidden) closeStreakModal(); });

for (const select of [el.registerCategory, el.readingCategory]) {
  for (const category of ReadingPath.categories) {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.label;
    select.appendChild(option);
  }
}
el.readingCategory.addEventListener("change", resetCategoryWarning);
el.categorySaveBtn.addEventListener("click", handleCategorySave);
el.changeCategoryBtn.addEventListener("click", () => { hideAuthModal(); openCategoryModal(); });
el.categoryCancelBtn.addEventListener("click", () => { if (hasReadingCategory()) el.categoryModal.hidden = true; });
el.categoryLogoutBtn.addEventListener("click", handleLogout);

// auth modal events (optional chaining = rezistență la SW care servește HTML vechi)
el.userChip.addEventListener("click", showAuthModal);
el.logoutBtn?.addEventListener("click", handleLogout);
el.loginBtn?.addEventListener("click", handleLogin);
el.authLogoutBtn?.addEventListener("click", handleLogout);
el.loginPassword?.addEventListener("keydown", (e) => { if (e.key === "Enter") (el.registerFields.hidden ? handleLogin : handleRegister)(); });
el.registerBtn?.addEventListener("click", handleRegister);
el.authCloseBtn?.addEventListener("click", hideAuthModal);
el.changePasswordBtn?.addEventListener("click", showPasswordForm);
el.passwordForm?.addEventListener("submit", handlePasswordChange);
el.passwordCancelBtn?.addEventListener("click", resetPasswordForm);
el.authModal?.addEventListener("click", (e) => { if (e.target === el.authModal) hideAuthModal(); });

renderScore();
renderPage();
Tracker.flush();

// Daca scorul sau pagina au fost actualizate pe alt dispozitiv, aduce-le la zi
// imediat ce utilizatorul revine in aplicatie — nu doar la login/reload. Fara
// asta, scorul se resincroniza la revenirea pe tab dar pagina ramanea inghetata
// la ce era local (syncProgressFromCloud rula o singura data per incarcare de
// pagina), asa ca cele doua puteau ajunge sa arate stari diferite.
// Pe calculator, trecerea dintr-o fereastră în alta nu ascunde pagina: acolo vine doar „focus”.
function resyncOnReturn() {
  if (document.hidden || !userName) return;
  refreshStreakDay();
  syncSessionFromCloud();
}
document.addEventListener("visibilitychange", resyncOnReturn);
window.addEventListener("focus", resyncOnReturn);

function refreshStreakDay() {
  if (!userName || !readingStreakStatus || readingStreakStatus.day === readingDayNumber(Date.now())) return;
  readingStreakStatus = null;
  readingStreakDays = null;
  renderReadingStreak();
  refreshReadingStreak();
}

// La revenirea internetului reîncercăm singuri (la revenirea în aplicație o face
// deja „visibilitychange").
window.addEventListener("online", () => {
  if (userName) syncSessionFromCloud();
});

// Actualizează și o aplicație rămasă deschisă peste pragul de la 03:00.
setInterval(refreshStreakDay, 30 * 1000);

// Arătăm modalul imediat — nu așteptăm Supabase (poate fi lent/offline).
// Dacă sesiunea se restaurează, onAuthStateChange ascunde modalul automat.
showAuthModal();

Auth.init((user) => {
  userName = user || "";
  if (categoryOwnerId !== Auth.getUserId()) {
    categoryReady = false;
    renderPage();
    closeStreakCelebration();
    // Contul s-a schimbat fără deconectare: streakul vechi nu trebuie să
    // rămână afișat până termină sincronizarea noului cont.
    if (user && readingStreakDays) {
      readingStreakDays = null;
      readingStreakStatus = null;
      renderReadingStreak();
    }
  }
  updateUserChip();
  if (user) {
    // Citim sesiunea după callback, pentru a evita blocarea internă a SDK-ului.
    setTimeout(() => syncSessionFromCloud(), 0);
  }
}).then(async (user) => {
  userName = user || "";
  updateUserChip();
  if (user) {
    hideAuthModal();
    await syncSessionFromCloud();
    if (hasReadingCategory()) showWelcomeMessage(userName);
  }
  runHiddenDemo();
});

// Adresă ascunsă pentru a vedea scena de streak fără cont și fără date:
//   …/citim-impreuna/?demo=streak          (7 zile)
//   …/citim-impreuna/?demo=streak&days=14  (alt număr de zile, 7–999)
// Nu citește și nu scrie nimic: doar afișează scena, cu zilele de azi.
function runHiddenDemo() {
  const params = new URLSearchParams(location.search);
  if (params.get("demo") === "welcome") {
    setTimeout(() => {
      hideAuthModal();
      showWelcomeMessage((params.get("name") || "Mihai").slice(0, 30));
    }, 1200);
    return;
  }
  if (params.get("demo") === "day") {
    const days = Math.min(999, Math.max(1, parseInt(params.get("days"), 10) || 5));
    const day = readingDayNumber(Date.now());
    setTimeout(() => {
      hideAuthModal();
      showDailyStreak({ days, day });
    }, 1200);
    return;
  }
  if (params.get("demo") !== "streak") return;
  const days = Math.min(999, Math.max(7, parseInt(params.get("days"), 10) || 7));
  // după restaurarea sesiunii, care ar închide scena (schimbare de cont)
  setTimeout(() => {
    hideAuthModal();
    showStreakCelebration({ days, reachedOn: readingDayNumber(Date.now()) });
  }, 1200);
}

if ("serviceWorker" in navigator) {
  let refreshing = false;
  // Când un service worker NOU preia controlul (doar la o actualizare, nu la
  // prima instalare), reîncărcăm o singură dată — utilizatorul primește
  // automat ultima versiune, fără să șteargă manual cache-ul.
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }
  navigator.serviceWorker
    .register("sw.js")
    .then((reg) => {
      reg.update();
      // mementoul a fost scos: curățăm ce rămăsese pe dispozitive
      reg.periodicSync?.unregister("citim-daily-reminder").catch(() => {});
      // verifică periodic dacă a apărut o versiune nouă (aplicația poate sta
      // deschisă zile întregi ca PWA instalat)
      setInterval(() => reg.update(), 30 * 60 * 1000);
    })
    .catch(() => {});
}
