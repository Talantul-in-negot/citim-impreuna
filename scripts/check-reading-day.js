const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const fn = source.match(/function readingDayNumber\([^]*?\n}/);
assert(fn);
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(fn[0], sandbox);
const day = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;
const cases = [
  ['2026-10-24T02:59:59+03:00', '2026-10-23'],
  ['2026-10-24T03:00:00+03:00', '2026-10-24'],
  ['2026-12-01T00:00:00+02:00', '2026-11-30'],
  ['2026-12-01T02:59:59+02:00', '2026-11-30'],
  ['2026-12-01T03:00:00+02:00', '2026-12-01'],
  ['2027-01-01T02:59:59+02:00', '2026-12-31'],
  // Ora de vară sare de la 02:59:59 la 04:00 în România.
  ['2026-03-29T00:59:59Z', '2026-03-28'],
  ['2026-03-29T01:00:00Z', '2026-03-29'],
  // La revenirea la ora de iarnă, ambele apariții ale orei 03 aparțin zilei noi.
  ['2026-10-24T23:59:59Z', '2026-10-24'],
  ['2026-10-25T00:00:00Z', '2026-10-25'],
  ['2026-10-25T01:00:00Z', '2026-10-25'],
];
for (const [timestamp, expected] of cases) {
  assert.equal(sandbox.readingDayNumber(timestamp), day(expected), timestamp);
}
const sql = fs.readFileSync(path.join(root, 'supabase/20261024_01_streak_day_starts_at_03.sql'), 'utf8');
assert.equal((sql.match(/\(\(e\.recorded_at at time zone 'Europe\/Bucharest'\) - interval '3 hours'\)::date/g) || []).length, 2,
  'SQL must group and select by the same local 03:00 boundary');
console.log(`Reading day: ${cases.length} timezone and 03:00 boundary cases passed.`);

// Aceeași lungime a streakului poate include sau nu ziua curentă.
vm.runInContext(source.match(/function streakFromDays\([^]*?\n}/)[0], sandbox);
vm.runInContext(source.match(/function calculateReadingStreak\([^]*?\n}/)[0], sandbox);
vm.runInContext(source.match(/function renderReadingStreak\([^]*?\n}/)[0], sandbox);
for (const name of ['streakMonthOf', 'buildStreakMonth']) {
  vm.runInContext(source.match(new RegExp(`function ${name}\\([^]*?\\n}`))[0], sandbox);
}
const now = Date.parse('2026-11-10T12:00:00+02:00');
sandbox.Date = class extends Date { static now() { return now; } };
const event = (date, verse = '1') => ({
  correct: true, chapter_ref: '1 Samuel 1', chapter_size: 2,
  verse_ref: verse, recorded_at: `${date}T12:00:00+02:00`,
});
const previousWeek = Array.from({ length: 7 }, (_, i) => {
  const date = `2026-11-${String(i + 3).padStart(2, '0')}`;
  return [event(date), event(date, '2')];
}).flat();
function element() {
  const classes = new Set();
  return {
    textContent: '', attributes: {},
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
      contains: name => classes.has(name),
    },
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
  };
}
sandbox.userName = 'Test';
sandbox.el = { streakStars: element(), streakCaption: element(), streakToday: element(), streakCount: element(),
  streakBtn: element(), streakHeadline: element(), streakBest: element(), streakModal: element() };
sandbox.el.streakStars.children = Array.from({ length: 7 }, element);
for (const [events, days, earned, position] of [
  [[], 0, false, 0],
  [previousWeek, 7, false, 0],
  [[...previousWeek, event('2026-11-10'), event('2026-11-10')], 7, false, 0],
  [[...previousWeek, event('2026-11-10'), event('2026-11-10', '2')], 8, true, 0],
  [[...previousWeek.slice(2), event('2026-11-10'), event('2026-11-10', '2')], 7, true, 6],
]) {
  const status = sandbox.calculateReadingStreak(events, null);
  assert.equal(status.days, days);
  assert.equal(status.todayCompleted, earned);
  sandbox.readingStreakStatus = status;
  sandbox.readingStreakDays = status.days;
  sandbox.renderReadingStreak();
  const stars = sandbox.el.streakStars.children;
  assert.equal(stars.filter(s => s.classList.contains('is-today')).length, 1);
  assert.equal(stars[position].classList.contains('is-today'), true);
  assert.equal(stars[position].classList.contains('is-pending'), !earned);
  assert.equal(stars[position].classList.contains('is-lit'), earned);
  assert.match(sandbox.el.streakToday.textContent, earned ? /câștigată/ : /completează un capitol/);
  // Butonul din antet: numărul streakului, flacără aprinsă doar când azi e îndeplinită.
  assert.equal(sandbox.el.streakCount.textContent, String(days));
  assert.equal(sandbox.el.streakBtn.classList.contains('is-lit'), earned);
  assert.match(sandbox.el.streakBtn.attributes['aria-label'], earned ? /de azi este îndeplinită/ : /încă nu ai terminat/);
  assert.equal(sandbox.el.streakHeadline.textContent, `${days} ${days === 1 ? 'zi' : 'zile'} la rând`);
}
// Încărcare în curs sau cont deconectat: flacăra stinsă, fără număr inventat.
sandbox.readingStreakDays = null;
sandbox.renderReadingStreak();
assert.equal(sandbox.el.streakCount.textContent, '–');
assert.equal(sandbox.el.streakBtn.classList.contains('is-lit'), false);
sandbox.userName = '';
sandbox.renderReadingStreak();
assert.equal(sandbox.el.streakModal.hidden, true, 'Signing out closes the streak calendar');

// Calendarul: luni la început de săptămână, zilele îndeplinite, ziua curentă și viitorul.
{
  const status = sandbox.calculateReadingStreak([...previousWeek, event('2026-11-10'), event('2026-11-10', '2')], null);
  assert.equal(status.best, 8);
  assert.equal(status.qualifyingDays.size, 8);
  const november = sandbox.buildStreakMonth(2026, 10, status.qualifyingDays, status.day);
  assert.equal(november.cells.filter(Boolean).length, 30);
  assert.equal(november.cells.findIndex(Boolean), 6, '1 November 2026 is a Sunday: six empty cells before it');
  assert.equal(november.done, 8);
  assert.deepEqual(Array.from(november.cells.filter((cell) => cell?.done), (cell) => cell.label), [3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(november.cells.find((cell) => cell?.today).label, 10);
  assert.equal(november.cells.find((cell) => cell?.label === 11).future, true);
  assert.equal(november.cells.find((cell) => cell?.label === 10).future, false);
  const december = sandbox.buildStreakMonth(2026, 11, status.qualifyingDays, status.day);
  assert.equal(december.done, 0);
  assert.equal(december.cells.findIndex(Boolean), 1, '1 December 2026 is a Tuesday');
  const split = sandbox.calculateReadingStreak([event('2026-11-01'), event('2026-11-01', '2'), event('2026-11-03'), event('2026-11-03', '2'),
    event('2026-11-04'), event('2026-11-04', '2'), event('2026-11-05'), event('2026-11-05', '2')], null);
  assert.equal(split.best, 3, 'The longest run counts consecutive days only');
}
console.log('Streak today: pending, duplicate verses, earned, and seven-day rollover passed.');

// Animația zilnică: o dată pe zi, nu peste altă animație, iar scena de 7 zile o înlocuiește.
{
  const store = new Map();
  let shown = 0;
  let overlayOpen = false;
  const ctx = {
    Auth: { getUserId: () => 'user-1' },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    document: { querySelector: () => (overlayOpen ? {} : null) },
    showDailyStreak: () => { shown += 1; },
  };
  vm.createContext(ctx);
  vm.runInContext(source.match(/function maybeShowDailyStreak\([^]*?\n}/)[0], ctx);
  const status = (day, todayCompleted = true) => ({ day, todayCompleted, days: 3 });
  ctx.maybeShowDailyStreak(status(100, false));
  assert.equal(shown, 0, 'No animation until today is completed');
  ctx.maybeShowDailyStreak(status(100));
  assert.equal(shown, 1);
  ctx.maybeShowDailyStreak(status(100));
  assert.equal(shown, 1, 'Only once per reading day');
  ctx.maybeShowDailyStreak(status(101), { skip: true });
  assert.equal(shown, 1, 'The 7-day scene replaces the daily one');
  ctx.maybeShowDailyStreak(status(101));
  assert.equal(shown, 1, 'The skipped day is still marked as shown');
  overlayOpen = true;
  ctx.maybeShowDailyStreak(status(102));
  assert.equal(shown, 1, 'Never stacked on top of another animation');
  overlayOpen = false;
  ctx.maybeShowDailyStreak(status(103));
  assert.equal(shown, 2, 'A new day shows it again');
  console.log('Daily streak animation: once a day, never stacked, 7-day scene supersedes passed.');
}
