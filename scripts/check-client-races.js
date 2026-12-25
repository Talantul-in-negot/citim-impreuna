// Patru curse din client, rulate pe codul real din js/app.js și sw.js:
//  1) streakul unui cont nu se refolosește pentru alt cont (nici cu același nume afișat);
//  2) la înregistrare, categoria se salvează sub categorySaving, ca sincronizarea pornită
//     de evenimentul de autentificare să nu deschidă fereastra de categorie;
//  3) service worker-ul servește offline un script/stil dintr-o versiune ?v= anterioară;
//  4) pe un alt telefon, răspunsurile așteaptă progresul din cont (altfel serverul le ignoră fără eroare).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const pick = (source, pattern, label) => {
  const match = source.match(pattern);
  assert.ok(match, `${label} not found`);
  return match[0];
};
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const tick = () => new Promise((resolve) => setImmediate(resolve));
const stubElement = () => new Proxy({}, { get: (target, key) => target[key] ??= { hidden: true, value: '', textContent: '', focus() {}, setAttribute() {} } });

async function checkStreak() {
  let owner = 'owner-a';
  const fetches = [];
  const context = {
    userName: 'Sergiu', // același nume afișat pentru ambele conturi
    el: stubElement(),
    renderReadingStreak() {},
    calculateReadingStreak: (events) => ({ days: events }),
    Auth: { getUserId: () => owner },
    Tracker: { enabled: true, fetchOwnReadingData: () => { const d = deferred(); fetches.push(d); return d.promise; } },
  };
  vm.createContext(context);
  vm.runInContext(`let readingStreakDays = null; let readingStreakStatus = null;
    ${pick(app, /let streakFetchPromise = null;\r?\nlet streakFetchOwner = null;/, 'streak state')}
    ${pick(app, /async function refreshReadingStreak\([^]*?\n}/, 'refreshReadingStreak')}`, context);

  const first = vm.runInContext('refreshReadingStreak()', context);
  await tick();
  vm.runInContext('refreshReadingStreak()', context); // același cont: refolosește cererea
  await tick();
  assert.equal(fetches.length, 1, 'The same account must reuse its in-flight request');

  owner = 'owner-b'; // cont nou, același nume
  const second = vm.runInContext('refreshReadingStreak()', context);
  await tick();
  assert.equal(fetches.length, 2, "Another account must not receive the previous account's request");

  fetches[1].resolve({ events: 3, baselineAt: null });
  await second;
  fetches[0].resolve({ events: 9, baselineAt: null }); // răspunsul întârziat al contului A
  await first;
  assert.equal(vm.runInContext('readingStreakDays', context), 3, "A late answer of the previous account must be ignored");
}

async function checkRegister() {
  const log = [];
  let categorySavingAtSave = null;
  let categorySavingAtSync = null;
  let failSave = false;
  const context = {
    el: stubElement(), userName: '', categorySaving: false,
    ReadingPath: { getCategory: () => ({}) },
    Auth: { signUp: async () => 'Nume', getUserId: () => 'owner' },
    Tracker: { saveCategory: async () => { categorySavingAtSave = context.categorySaving; if (failSave) throw new Error('offline'); return {}; } },
    guardAgainstAccountSwitch() {}, applyReadingProfile() {}, hideAuthModal() {}, updateUserChip() {}, showWelcomeMessage: (name, isNew) => log.push(`welcome:${isNew}`),
    setRegisterMode: (on) => { log.push(`register:${on}`); context.el.registerFields.hidden = !on; },
    setAuthError() {}, hasReadingCategory: () => true,
    openCategoryModal: () => log.push('openCategoryModal'),
    syncSessionFromCloud: async () => { categorySavingAtSync = context.categorySaving; },
  };
  context.el.loginUsername.value = 'nume';
  context.el.loginPassword.value = 'parola1';
  context.el.registerCategory.value = 'grades_2_3';
  vm.createContext(context);
  vm.runInContext(pick(app, /async function handleRegister\(\)[^]*?\n}/, 'handleRegister'), context);

  // Prima apăsare pe „Creează cont” doar arată categoria; contul se creează la a doua.
  context.el.registerFields.hidden = true;
  await vm.runInContext('handleRegister()', context);
  assert.deepEqual(log, ['register:true'], 'The first press only opens the category fields');
  assert.equal(categorySavingAtSave, null, 'The first press must not create the account');

  await vm.runInContext('handleRegister()', context);
  assert.ok(log.includes('welcome:true'), 'A new account gets the first-time welcome, not „Bine ai revenit”');
  assert.equal(categorySavingAtSave, true, 'The category must be saved while categorySaving is set');
  assert.equal(categorySavingAtSync, false, 'The own sync must run after categorySaving is released (it returns early otherwise)');

  failSave = true;
  context.el.loginPassword.value = 'parola1'; // handleRegister golește câmpul după succes
  await vm.runInContext('handleRegister()', context);
  assert.equal(context.categorySaving, false, 'A failed save must still release categorySaving');
  assert.ok(log.includes('openCategoryModal'), 'A failed save still lets the user retry the category');
}

async function checkServiceWorker() {
  const handlers = {};
  const cached = new Map([['https://app.test/js/app.js?v=72', 'OLD_APP'], ['https://app.test/css/style.css?v=55', 'CSS'], ['https://app.test/js/auth.js?v=50', 'AUTH_EXACT']]);
  const normalize = (url, ignoreSearch) => (ignoreSearch ? url.split('?')[0] : url);
  const context = {
    URL,
    self: { location: { origin: 'https://app.test' }, addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} }, registration: {} },
    caches: {
      match: async (request, options = {}) => {
        const wanted = normalize(request.url, options.ignoreSearch);
        for (const [url, body] of cached) if (normalize(url, options.ignoreSearch) === wanted) return body;
        return undefined;
      },
      open: async () => ({ put() {} }), keys: async () => [], delete: async () => true,
    },
    fetch: () => Promise.reject(new Error('offline')),
    clients: { matchAll: async () => [] }, indexedDB: {}, Promise,
  };
  vm.createContext(context);
  vm.runInContext(sw, context);
  const serve = async (url) => {
    let answer;
    handlers.fetch({ request: { method: 'GET', url }, respondWith: (promise) => { answer = promise; } });
    return answer;
  };
  assert.equal(await serve('https://app.test/js/auth.js?v=50'), 'AUTH_EXACT', 'An exact cache hit wins');
  assert.equal(await serve('https://app.test/js/app.js?v=73'), 'OLD_APP', 'A newer ?v= script falls back to the cached version offline');
  assert.equal(await serve('https://app.test/css/style.css?v=56'), 'CSS', 'Same for stylesheets');
  assert.equal(await serve('https://app.test/media/bible-book.webp?v=3'), undefined, 'Other files keep the exact-match rule');
}

async function checkProgressGate() {
  const stored = new Map();
  let attempts = [];
  let logged = 0;
  let waitLimit = null;
  const context = {
    userName: 'Nume', categorySaving: false, page: 0, cycle: 0,
    correctThisCycle: new Set(), solvedThisCycle: new Set(),
    el: stubElement(), navigator: { onLine: true },
    localStorage: { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: (key) => stored.delete(key) },
    // Limita de așteptare se declanșează manual; pauzele dintre încercări, imediat.
    setTimeout: (fn, ms) => (ms === 5000 ? (waitLimit = fn, 0) : setImmediate(fn)), clearTimeout: () => {},
    save() {},
    STORAGE_PAGE_MISTAKES: 'm', STORAGE_SOLVED: 's', STORAGE_CORRECT: 'c', STORAGE_CREDITED: 'p',
    Auth: { getUserId: () => 'owner' },
    Tracker: { enabled: true, log: () => { logged += 1; }, hasPendingEvents: () => true },
    hasReadingCategory: () => true,
    guardAgainstAccountSwitch() {}, hideAuthModal() {},
    syncScoreFromServer: async () => {},
    loadReadingProfile: async () => true,
    syncProgressFromCloud: () => { const d = deferred(); attempts.push(d); return d.promise; },
  };
  vm.createContext(context);
  vm.runInContext(`let sessionSyncPromise = null; let sessionSyncOwner = null; let progressSynced = false;
    ${pick(app, /const STORAGE_SYNCED = [^]*?let readingScreen = true;/, 'progress gate state')}
    ${pick(app, /function waitingForProgress\(\)[^]*?\n}/, 'waitingForProgress')}
    ${pick(app, /function updateCheckButton\(\)[^]*?\n}/, 'updateCheckButton')}
    ${pick(app, /async function syncSessionFromCloud\(\)[^]*?\n}/, 'syncSessionFromCloud')}
    ${pick(app, /function checkAnswers\(\)[^]*?\n}/, 'checkAnswers')}`, context);
  const run = (code) => vm.runInContext(code, context);
  const button = () => context.el.checkBtn;
  const settle = async (ok) => {
    await tick();
    if (ok) { run('progressSynced = true'); stored.set(run('STORAGE_SYNCED'), 'owner'); } // ca sincronizarea reală
    attempts.at(-1).resolve();
    await tick();
    await tick();
  };

  // Telefon nou: cât se descarcă istoricul nu pleacă niciun răspuns.
  let sync = run('syncSessionFromCloud()');
  await tick();
  assert.equal(button().disabled, true, 'A new device must not accept answers while progress is loading');
  assert.match(button().textContent, /Se încarcă/);
  run('checkAnswers()');
  assert.equal(logged, 0, 'No answer may be logged before the progress arrives');
  await settle(true);
  await sync;
  assert.equal(button().disabled, false, 'The button must come back after the sync');
  assert.equal(button().textContent, 'Verifică');

  // Telefon nou, sincronizarea eșuează de trei ori: rămâne blocat, dar se poate reîncerca.
  stored.clear();
  attempts = [];
  sync = run('syncSessionFromCloud()');
  for (let i = 0; i < 3; i++) { await settle(false); await tick(); }
  await sync;
  assert.equal(button().disabled, false, 'The retry button must be clickable');
  assert.match(button().textContent, /Reîncearcă/);
  attempts = [];
  run('checkAnswers()');
  await tick();
  assert.equal(logged, 0);
  assert.equal(attempts.length, 1, 'Clicking retry must start a new sync');
  await settle(true);

  // Telefon care are deja progresul: fără internet se poate citi ca înainte.
  stored.set(run('STORAGE_SYNCED'), 'owner');
  context.navigator.onLine = false;
  attempts = [];
  sync = run('syncSessionFromCloud()');
  await tick();
  assert.equal(button().disabled, false, 'Offline reading must keep working on a device that has the progress');
  assert.equal(run('waitingForProgress()'), false);
  await settle(true);
  await sync;

  // Același telefon, cu internet: poate fi în urmă față de alt telefon, deci așteaptă.
  context.navigator.onLine = true;
  attempts = [];
  sync = run('syncSessionFromCloud()');
  await tick();
  assert.equal(run('waitingForProgress()'), true, 'A stale device must wait for the sync');
  await settle(true);
  await sync;
  assert.equal(run('waitingForProgress()'), false);

  // Internet foarte slab: după limită, telefonul care are progresul poate citi.
  attempts = [];
  sync = run('syncSessionFromCloud()');
  await tick();
  assert.equal(button().disabled, true);
  waitLimit();
  assert.equal(button().disabled, false, 'A slow network must not block a device that has the progress');
  assert.equal(button().textContent, 'Verifică');
  await settle(true);
  await sync;

  // Telefonul nou rămâne blocat și după limită: ar citi de la prima pagină.
  stored.clear();
  attempts = [];
  sync = run('syncSessionFromCloud()');
  await tick();
  waitLimit();
  assert.equal(button().disabled, true, 'A new device must keep waiting');
  await settle(true);
  await sync;

  // Progresul șters la schimbarea contului trebuie adus din nou, chiar dacă
  // același cont mai fusese sincronizat pe telefon.
  assert.equal(run('waitingForProgress()'), false);
  vm.runInContext(pick(app, /function resetLocalProgressForAccountSwitch\(\)[^]*?\n}/, 'reset'), context);
  run('resetLocalProgressForAccountSwitch()');
  assert.equal(run('waitingForProgress()'), true, 'Returning to an account after a switch must wait for its progress');

  // Fără cont nu se blochează nimic.
  context.userName = '';
  stored.clear();
  assert.equal(run('waitingForProgress()'), false);

  assert.match(pick(app, /async function syncProgressFromCloud\([^]*?\n}/, 'syncProgressFromCloud'),
    /storeLocal\(STORAGE_SYNCED, requestedOwner\)/, 'A successful sync must be remembered on the device');
}

// Clasamentul citit de pe server aduce la zi și steluța, dacă arată altceva.
async function checkLeaderboardSync() {
  const run = async (mine, shown) => {
    let syncs = 0;
    const node = () => ({ appendChild() {}, addEventListener() {}, set innerHTML(v) {} });
    const context = {
      score: shown, readingScreen: true, el: { container: node() }, document: { createElement: node },
      renderPage() {}, renderStatsFromScores() {}, syncProgressFromCloud: async () => {}, syncScoreFromServer: () => { syncs++; },
      Auth: { getUserId: () => 'eu', isLoggedIn: () => true },
      Tracker: { enabled: true, fetchScores: async () => [{ user_id: 'altul', points: 5 }, { user_id: 'eu', points: mine }] },
    };
    for (const k of ['closeStreakModal', 'closeStreakCelebration', 'updateCheckButton', 'hideDailyStreak']) context[k] = () => {};
    Object.assign(context.el, { checkBtn: {}, nextBtn: {}, progress: {}, cheer: {} });
    vm.createContext(context);
    vm.runInContext(pick(app, /async function renderStats\(\)[^]*?\n}/, 'renderStats'), context);
    await context.renderStats();
    return syncs;
  };
  assert.equal(await run(101060, 100920), 1, 'A newer score on the server must refresh the star');
  assert.equal(await run(101060, 101060), 0);
}

(async () => {
  await checkLeaderboardSync();
  await checkStreak();
  await checkRegister();
  await checkServiceWorker();
  await checkProgressGate();
  console.log('Client races: streak bound to the account, register saves the category under categorySaving, service worker falls back to an older ?v= script offline, answers wait for the account progress.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
