// Un server care nu răspunde niciodată (conexiune moartă pe telefon) nu are voie
// să blocheze aplicația: fiecare cerere se întrerupe, coada rămâne intactă, iar
// ecranul oferă „Reîncearcă" în loc să ceară din nou categoria.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
const MESSAGE = /Nu pot contacta serverul/;

// Cererea se termină doar dacă e întreruptă prin semnal.
const hangingFetch = (calls) => (url, init = {}) => {
  calls.push(url);
  return new Promise((_, reject) => {
    init.signal?.addEventListener('abort', () => reject(new Error('This operation was aborted')));
  });
};
// Aceleași limite, scurtate ca testul să nu dureze zeci de secunde.
const fastTimeout = (delays) => (fn, ms) => { delays.push(ms); return setTimeout(fn, 5); };

function loadTracker({ token = 'token' } = {}) {
  const storage = new Map();
  const calls = [];
  const delays = [];
  const context = {
    SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon',
    Auth: { getUserId: () => 'user-1', getAccessToken: async () => token },
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    navigator: {}, window: { addEventListener: () => {} },
    AbortController, setTimeout: fastTimeout(delays), clearTimeout, console,
    fetch: hangingFetch(calls),
  };
  vm.createContext(context);
  vm.runInContext(`${read('tracker.js')}\nthis.Tracker = Tracker;`, context);
  return { Tracker: context.Tracker, storage, calls, delays, context };
}

async function checkTracker() {
  const { Tracker, storage, delays } = loadTracker();
  await assert.rejects(() => Tracker.fetchOwnProfile(), MESSAGE);
  assert(delays.includes(15000), 'Requests get a 15 second limit');
  assert.equal(await Tracker.fetchOwnScore(), null, 'No answer must not look like zero points');
  await assert.rejects(() => Tracker.fetchUserEvents('Test'), MESSAGE);
  await assert.rejects(() => Tracker.fetchOwnReadingData(), MESSAGE);
  await assert.rejects(() => Tracker.saveCategory('grades_2_3', { initial: true }), MESSAGE);
  Tracker.log({ verse_ref: '1 Samuel 1:1', chosen: 'x', cycle: 0 });
  assert.equal(await Tracker.flush(), false);
  assert.equal(JSON.parse(storage.get('ci_pending_events')).length, 1, 'The unsent answer stays queued');

  const noToken = loadTracker({ token: null });
  await assert.rejects(() => noToken.Tracker.fetchOwnProfile(), MESSAGE);
  assert.equal(await noToken.Tracker.fetchOwnScore(), null);
  assert.equal(noToken.calls.length, 0, 'A signed-in user is never queried anonymously');
}

// La reluarea lecturii se cer doar parcursurile de la cel curent încolo, nu tot
// istoricul (mii de răspunsuri pe un telefon nou).
async function checkCycleFilter() {
  const { Tracker, calls } = loadTracker();
  await assert.rejects(() => Tracker.fetchUserEvents('Test', 6), MESSAGE);
  assert.match(calls.at(-1), /&cycle=gte\.6(&|$)/);
  // Parcursul 0 poate avea rânduri vechi cu cycle null, deci fără filtru.
  await assert.rejects(() => Tracker.fetchUserEvents('Test', 0), MESSAGE);
  assert.doesNotMatch(calls.at(-1), /cycle=gte/);
  await assert.rejects(() => Tracker.fetchUserEvents('Test', null), MESSAGE);
  assert.doesNotMatch(calls.at(-1), /cycle=gte/, 'An unknown cycle falls back to the full history');
}

// Funcțiile de citire: un singur apel când există; la refuz (migrare neaplicată)
// se revine la istoric.
async function checkReadingRpc() {
  const hanging = loadTracker();
  await assert.rejects(() => hanging.Tracker.fetchReadingPosition(), MESSAGE);
  assert.match(hanging.calls.at(-1), /rpc\/get_reading_position$/);

  const answer = (status, body) => ({ ok: status < 400, status, json: async () => body });
  const serve = (handler) => {
    const tracker = loadTracker();
    tracker.context.fetch = async (url) => { tracker.calls.push(url); return handler(url); };
    return tracker;
  };
  const ready = serve((url) => answer(200, url.endsWith('get_reading_days') ? { days: [20600] } : { cycle: 2 }));
  assert.equal((await ready.Tracker.fetchReadingPosition()).cycle, 2);
  assert.equal(JSON.stringify(await ready.Tracker.fetchOwnReadingData()), '{"days":[20600]}');
  assert.equal(ready.calls.length, 2, 'One request each, no history download');

  const missing = serve((url) => (url.includes('/rpc/') ? answer(404, {})
    : answer(200, url.includes('/scores?') ? [{ baseline_at: null }] : [])));
  assert.equal(await missing.Tracker.fetchReadingPosition(), null);
  assert.equal(JSON.stringify(await missing.Tracker.fetchOwnReadingData()), '{"baselineAt":null,"events":[]}');
}

async function checkAuth() {
  const calls = [];
  const delays = [];
  let config;
  let listening = false;
  const never = () => new Promise(() => {});
  const context = {
    SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon',
    AbortController, setTimeout: fastTimeout(delays), clearTimeout, fetch: hangingFetch(calls),
    supabase: { createClient: (_url, _key, options) => {
      config = options;
      return { auth: {
        getSession: never, signInWithPassword: never, signUp: never,
        onAuthStateChange: () => { listening = true; },
      } };
    } },
  };
  vm.createContext(context);
  vm.runInContext(`${read('auth.js')}\nthis.api = Auth;`, context);
  assert.equal(await context.api.init(() => {}), null);
  assert(listening, 'The session listener is registered even if the session cannot be read yet');
  assert.equal(await context.api.getAccessToken(), null);
  await assert.rejects(() => context.api.signIn('Test', 'example-password'), /Nu se poate contacta serverul/);
  await assert.rejects(() => context.api.signUp('Test', 'example-password', 'grades_2_3'), /Nu se poate contacta serverul/);
  // Cererile SDK-ului (conectare, reînnoirea sesiunii) au și ele limită de timp.
  await assert.rejects(() => config.global.fetch('https://example.supabase.co/auth/v1/token', {}),
    (error) => error.name === 'TypeError' && error.message === 'Failed to fetch');
}

async function checkGate() {
  const app = read('app.js');
  let modalOpened = 0;
  let synced = 0;
  let cached = null;
  const button = { addEventListener: (_, handler) => { button.click = handler; } };
  const container = {
    innerHTML: '',
    querySelector: () => (container.innerHTML.includes('retry-sync') ? button : null),
  };
  const context = {
    userName: 'Test', categoryOwnerId: null, categoryReady: false,
    el: { container },
    Auth: { getUserId: () => 'user-1' },
    Tracker: { fetchOwnProfile: async () => { throw new Error('offline'); } },
    cachedReadingProfile: () => cached,
    openCategoryModal: () => modalOpened++,
    setAuthError: () => {},
    applyReadingProfile: () => { context.categoryOwnerId = 'user-1'; },
    hasReadingCategory: () => context.categoryOwnerId === 'user-1',
    syncSessionFromCloud: () => synced++,
  };
  context.renderPage = () => context.renderReadingGate();
  vm.createContext(context);
  vm.runInContext('var profileLoadFailed = false;', context);
  for (const name of ['renderReadingGate', 'retrySync', 'loadReadingProfile']) {
    const match = app.match(new RegExp(`(?:async )?function ${name}\\([^]*?\\n}`));
    assert(match, name);
    vm.runInContext(match[0], context);
  }
  context.renderPage();
  assert.match(container.innerHTML, /Se încarcă lectura ta/, 'While loading, do not ask for the category');
  assert.equal(await context.loadReadingProfile('user-1'), false);
  assert.match(container.innerHTML, MESSAGE);
  assert.match(container.innerHTML, /Reîncearcă<\/button>/);
  assert.equal(modalOpened, 0, 'A network failure must not open the category dialog');
  button.click();
  assert.equal(synced, 1);
  assert.match(container.innerHTML, /Se încarcă lectura ta/);

  cached = { category_id: 'grades_2_3', epistle_revision: 0 };
  assert.equal(await context.loadReadingProfile('user-1'), true, 'The saved category keeps reading available offline');

  context.userName = '';
  context.categoryOwnerId = null;
  context.renderPage();
  assert.match(container.innerHTML, /Alege categoria de vârstă/, 'Signed out keeps the original text');
  assert(/addEventListener\("online"[^]{0,120}syncSessionFromCloud\(\)/.test(app), 'Reconnecting retries the sync');
}

async function main() {
  await checkTracker();
  await checkCycleFilter();
  await checkReadingRpc();
  await checkAuth();
  await checkGate();
  console.log('Request timeouts: a silent server aborts every request, keeps the queue, never queries anonymously, and offers a retry.');
}

// Dacă o promisiune rămâne blocată, Node se închide singur: eșecul e implicit.
process.exitCode = 1;
main().then(() => { process.exitCode = 0; }, (error) => { console.error(error); });
