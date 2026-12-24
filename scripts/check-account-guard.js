// Starea locală a unui tab nu are voie să rămână a contului A după ce alt tab
// a conectat contul B și a rescris ci_user în localStorage.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');

function makeTab(storage, userId) {
  const resets = [];
  const context = {
    STORAGE_USER: 'ci_user',
    localStorage: {
      getItem: (key) => (key in storage ? storage[key] : null),
      setItem: (key, value) => { storage[key] = String(value); },
      removeItem: (key) => { delete storage[key]; },
    },
    Auth: { getUserId: () => context.signedIn },
    signedIn: userId,
    resetLocalProgressForAccountSwitch: () => resets.push(context.signedIn),
  };
  vm.createContext(context);
  vm.runInContext(
    app.match(/function storeLocal\([^]*?\n}/)[0] + '\n' +
    app.match(/let localStateOwner = [^]*?\nfunction guardAgainstAccountSwitch\([^]*?\n}/)[0],
    context);
  return { context, resets };
}

// 1. Primul cont de pe dispozitiv nu resetează nimic (cititorul anonim își păstrează progresul).
{
  const storage = {};
  const { context, resets } = makeTab(storage, 'user-a');
  vm.runInContext('guardAgainstAccountSwitch()', context);
  assert.deepEqual(resets, [], 'The first account must keep local progress');
  assert.equal(storage.ci_user, 'user-a');
}

// 2. Același cont, reîncărcare: fără reset.
{
  const storage = { ci_user: 'user-a' };
  const { context, resets } = makeTab(storage, 'user-a');
  vm.runInContext('guardAgainstAccountSwitch()', context);
  assert.deepEqual(resets, [], 'The same account must not reset');
}

// 3. Alt cont în același tab: reset.
{
  const storage = { ci_user: 'user-a' };
  const { context, resets } = makeTab(storage, 'user-a');
  vm.runInContext('guardAgainstAccountSwitch()', context);
  context.signedIn = 'user-b';
  vm.runInContext('guardAgainstAccountSwitch()', context);
  assert.deepEqual(resets, ['user-b'], 'Switching accounts in the same tab must reset');
}

// 4. Alt tab a conectat B și a rescris ci_user: acest tab trebuie să reseteze oricum.
{
  const storage = { ci_user: 'user-a' };
  const { context, resets } = makeTab(storage, 'user-a');
  vm.runInContext('guardAgainstAccountSwitch()', context);
  storage.ci_user = 'user-b'; // scris de celălalt tab
  context.signedIn = 'user-b'; // evenimentul de autentificare ajunge și aici
  vm.runInContext('guardAgainstAccountSwitch()', context);
  assert.deepEqual(resets, ['user-b'],
    'State owned by account A must be reset when another tab already rewrote ci_user to B');
}

// 5. Statistica robotelului: fiecare cont își vede doar lista lui și o regăsește la întoarcere.
{
  const stats = 'stat:citim-impreuna', quiz = 'stat:citim-intrebari';
  const storage = { ci_user: 'user-a', [stats]: 'greselile A', [quiz]: 'intrebarile A', 'stat:mate': 'mate' };
  const { context } = makeTab(storage, 'user-a');
  const signIn = (tab, id) => { tab.signedIn = id; vm.runInContext('guardAgainstAccountSwitch()', tab); };
  signIn(context, 'user-a');
  assert.equal(storage[stats], 'greselile A', 'The last account keeps the list from before this change');

  signIn(context, 'user-b');
  assert.ok(!(stats in storage) && !(quiz in storage), 'Account B must not see the mistakes of account A');
  assert.deepEqual(Object.keys(storage).filter((k) => k.startsWith('stat:')), ['stat:mate'],
    'The shared screen lists every stat: key, so the list of A must be parked under another prefix');
  storage[stats] = 'greselile B';

  // Al doilea tab, rămas pe A, primește și el schimbarea: schimbul nu se face de două ori.
  const other = makeTab(storage, 'user-a').context;
  vm.runInContext("localStateOwner = 'user-a'", other);
  signIn(other, 'user-b');
  assert.equal(storage[stats], 'greselile B', 'A second tab must not swap the lists again');

  signIn(context, 'user-a');
  assert.equal(storage[stats], 'greselile A', 'Account A gets its own list back');
  assert.equal(storage[quiz], 'intrebarile A');
  signIn(context, 'user-b');
  assert.equal(storage[stats], 'greselile B', 'Account B gets its own list back');
  assert.ok(!(quiz in storage));
  assert.equal(storage['stat:mate'], 'mate', 'Other apps are left alone');
}

// 6. Cititorul fără cont care își face primul cont își păstrează statistica.
{
  const storage = { 'stat:citim-impreuna': 'anonim' };
  const { context } = makeTab(storage, 'user-a');
  vm.runInContext('guardAgainstAccountSwitch()', context);
  assert.equal(storage['stat:citim-impreuna'], 'anonim');
}

console.log('Account guard: local state is reset on any account switch, including from another tab; each account keeps its own statistics.');
