// Un cont fără categorie trebuie să vadă propriul scor, inclusiv valoarea zero.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');

async function main() {
  let owner = 'new-account';
  const storage = new Map([['ci_user', 'previous-account']]);
  const context = {
    score: 70, userName: 'Test', STORAGE_USER: 'ci_user',
    Auth: { getUserId: () => owner },
    localStorage: { getItem: key => storage.get(key) ?? null },
    el: { score: {}, scoreChip: {}, cardsBtn: {} },
    Flashcards: { isUnlocked: points => points >= 50000, devUnlock: () => false, load: () => Promise.resolve(false) },
    saves: 0, save: () => context.saves++,
    categorySaving: false, sessionSyncPromise: null, sessionSyncOwner: null,
    progressLoading: false, progressWaitOver: false, PROGRESS_WAIT_MS: 5000, updateCheckButton: () => {},
    setTimeout: () => 0, clearTimeout: () => {},
    sent: 0, answersGiven: 0,
    Tracker: { fetchOwnScore: async () => 0, sends: () => context.sent, hasPendingEvents: () => false, fetchReadingPosition: async () => null },
    guardAgainstAccountSwitch: () => { context.score = 0; storage.set('ci_user', owner); },
    loadReadingProfile: async () => false,
    syncProgressFromCloud: () => { throw new Error('No category: reading sync must remain gated'); },
  };
  vm.createContext(context);
  vm.runInContext(source.match(/let scoreReadAt = -1;/)[0], context);
  for (const name of ['renderScore', 'syncScoreFromServer', 'syncSessionFromCloud']) {
    const match = source.match(new RegExp(`(?:async )?function ${name}\\([^]*?\\n}`));
    assert(match, name);
    vm.runInContext(match[0], context);
  }
  context.renderScore();
  assert.equal(context.el.score.textContent, '–', 'Never display the previous account score during auth restoration');
  await context.syncSessionFromCloud();
  assert.equal(context.score, 0);
  assert.equal(context.el.score.textContent, 0, 'The category gate must not hide the authoritative zero');
  assert.equal(context.saves, 1);

  // Punctajul, categoria și poziția pleacă împreună, fără să se aștepte una pe alta.
  const asked = [];
  const hold = (name) => () => { asked.push(name); return new Promise(() => {}); };
  const { fetchOwnScore, fetchReadingPosition } = context.Tracker;
  const { loadReadingProfile } = context;
  context.Tracker.fetchOwnScore = hold('punctaj');
  context.Tracker.fetchReadingPosition = hold('pozitie');
  context.loadReadingProfile = hold('categorie');
  context.syncSessionFromCloud();
  assert.deepEqual([...asked].sort(), ['categorie', 'pozitie', 'punctaj']);
  // Cu răspunsuri netrimise, poziția așteaptă trimiterea lor.
  asked.length = 0; context.sessionSyncPromise = null;
  context.Tracker.hasPendingEvents = () => true;
  context.syncSessionFromCloud();
  assert.deepEqual([...asked].sort(), ['categorie', 'punctaj']);
  context.sessionSyncPromise = null;
  context.Tracker.hasPendingEvents = () => false;
  Object.assign(context.Tracker, { fetchOwnScore, fetchReadingPosition });
  context.loadReadingProfile = loadReadingProfile;

  // O poziție care eșuează înainte de alegerea categoriei nu rămâne o eroare netratată.
  context.Tracker.fetchReadingPosition = async () => { throw new Error('offline'); };
  await context.syncSessionFromCloud();

  // Poziția cerută odată cu profilul se folosește o singură dată: la reîncercare se
  // cere alta, altfel o singură cădere a rețelei ar strica toate încercările.
  const used = [];
  const { syncProgressFromCloud, loadReadingProfile: noProfile, setTimeout: noTimer } = context;
  Object.assign(context, {
    el: { ...context.el, categoryModal: {} }, hideAuthModal: () => {},
    loadReadingProfile: async () => true,
    setTimeout: (fn, ms) => { if (ms !== 5000) setImmediate(fn); return 0; },
    syncProgressFromCloud: async (early) => { used.push(early); context.progressSynced = used.length === 2; },
  });
  await context.syncSessionFromCloud();
  assert.equal(used.length, 2);
  assert(used[0]?.position, 'The first attempt uses the early position');
  assert.equal(used[1], null, 'A retry must ask for a new position');
  Object.assign(context, { syncProgressFromCloud, loadReadingProfile: noProfile, setTimeout: noTimer });

  // Punctajul reține câte trimiteri erau acceptate la cerere, nu la răspuns.
  const readAt = () => vm.runInContext('scoreReadAt', context);
  assert.equal(readAt(), 0);
  context.sent = 4;
  context.Tracker.fetchOwnScore = async () => { context.sent = 5; return 0; };
  await context.syncScoreFromServer();
  assert.equal(readAt(), 4, 'A score requested before a send is outdated');

  // Același cont poate afișa propriul scor salvat când rețeaua e indisponibilă.
  context.score = 120;
  context.Tracker.fetchOwnScore = async () => null;
  await context.syncScoreFromServer();
  context.renderScore();
  assert.equal(context.el.score.textContent, 120);
  assert.equal(readAt(), -1, 'A failed read must be repeated');

  let finishRequest;
  context.Tracker.fetchOwnScore = () => new Promise(resolve => { finishRequest = resolve; });
  const pending = context.syncScoreFromServer();
  owner = 'another-account';
  context.score = 25;
  context.renderScore();
  assert.equal(context.el.score.textContent, '–');
  finishRequest(999);
  await pending;
  assert.equal(context.score, 25, 'An earlier account request must not overwrite the current account');
  context.userName = '';
  context.renderScore();
  assert.equal(context.el.score.textContent, '–');

  // Butonul de întrebări: doar pentru contul care își vede propriul scor și are 50.000 de puncte.
  owner = 'new-account'; context.userName = 'Test'; storage.set('ci_user', owner);
  context.score = 49999; context.renderScore();
  assert.equal(context.el.cardsBtn.hidden, true, 'Sub 50.000 de puncte butonul de întrebări rămâne ascuns');
  context.score = 50000; context.renderScore();
  assert.equal(context.el.cardsBtn.hidden, false, 'La 50.000 de puncte butonul de întrebări apare');
  owner = 'another-account'; context.renderScore();
  assert.equal(context.el.cardsBtn.hidden, true, 'Scorul altui cont nu deblochează butonul');
  console.log('Account scores: category gate, account switches, offline cache and stale requests passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
