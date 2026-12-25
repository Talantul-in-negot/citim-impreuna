// Fundalul animat: se oprește când nu se atinge nimic, pornește la atingere fără
// salt și merge la fel de repede oricâte cadre se desenează.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/scenes.js'), 'utf8');

// `lag`: ora cadrului e puțin în urma ceasului paginii, ca în browser.
function start({ phone, reduced = false, lag = 0, step = 1000 / 60 }) {
  let now = 1000, queued = null;
  const listeners = {}, times = [], steps = [], alphas = [], images = [], states = [];
  const on = (name, fn) => { (listeners[name] ||= []).push(fn); };
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: (_, key, value) => { if (key === 'globalAlpha') alphas.push(value); return true; } });
  const canvas = { getContext: () => ctx };
  const context = {
    window: {
      innerWidth: 375, innerHeight: 812, devicePixelRatio: 2, addEventListener: on,
      matchMedia: (query) => (query.includes('coarse') ? { matches: phone }
        : { matches: reduced, addEventListener: (_, fn) => on('reduced', fn) }),
    },
    document: { hidden: false, getElementById: () => canvas, addEventListener: on },
    performance: { now: () => now }, Image: class { constructor() { images.push(this); } },
    requestAnimationFrame: (fn) => { assert.equal(queued, null, 'Only one animation loop'); queued = fn; },
    times, steps, states,
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  vm.runInContext("globalThis.show = (id) => SceneEngine.show({ id, init: () => ({}), draw: (c, w, h, t, state) => { times.push(t); steps.push(frameStep); states.push(state); } }); show('test');", context);
  const run = (ms) => {
    for (const end = now + ms; now < end;) { now += step; const fn = queued; queued = null; fn?.(now - lag); }
  };
  const fire = (name) => listeners[name].forEach((fn) => fn());
  return {
    run, times, steps, alphas, images, states, show: context.show, idle: () => queued === null,
    touch: () => fire('pointerdown'), resize: () => fire('resize'),
    hide: (ms) => { now += ms; fire('visibilitychange'); }, // ascunsă: nu se desenează niciun cadru
    setReduced: (on) => { reduced = on; fire('reduced'); },
  };
}

for (const [phone, low, high] of [[true, 28, 31], [false, 58, 61]]) {
  const engine = start({ phone });
  engine.run(1000);
  const drawn = engine.times.length;
  assert(drawn >= low && drawn <= high, `${drawn} frames in a second`);
  const moved = engine.steps.reduce((a, b) => a + b, 0);
  assert(Math.abs(moved - 60) < 3, 'Clouds move at the same speed at any frame rate');

  engine.run(20000);
  assert(engine.idle(), 'Nothing is drawn when nobody touches the screen');
  const before = engine.times.at(-1);
  engine.run(60000);
  engine.touch();
  engine.touch();
  engine.run(200);
  const next = engine.times.find((t) => t > before);
  assert(next - before < 101, 'The scene continues where it stopped');
  engine.run(21000);
  const count = engine.times.length;
  engine.resize();
  engine.run(100);
  assert(engine.times.length > count, 'A resized canvas is drawn again');
  // Redimensionarea golește canvasul: se desenează chiar la cadrul următor, altfel clipește.
  for (let i = 0; i < 4; i++) {
    const drawnBefore = engine.times.length;
    engine.resize();
    engine.run(16);
    assert(engine.times.length > drawnBefore, 'A resized canvas must not stay blank for a frame');
    engine.run(17 * i);
  }
}

// Redimensionarea (bara de adrese, rotirea) nu mută norii: starea scenei rămâne aceeași.
{
  const engine = start({ phone: true });
  engine.run(100);
  engine.resize();
  engine.run(100);
  assert.equal(new Set(engine.states).size, 1, 'Resizing must keep the scene state');
}

// Aplicația ascunsă un timp, scurt sau lung, continuă de unde a rămas.
for (const away of [5000, 60000]) {
  const engine = start({ phone: true });
  engine.run(3000);
  const before = engine.times.at(-1);
  engine.hide(away);
  engine.run(100);
  assert(engine.times.at(-1) > before, 'Returning starts the scene again');
  assert(engine.times.at(-1) - before < 200, 'Returning must not jump');
}

// La schimbarea scenei, trecerea nu începe cu valori negative (ar clipi imaginea nouă).
{
  const engine = start({ phone: false, lag: 25 });
  engine.run(3000);
  engine.show('alta');
  engine.run(500);
  assert(engine.alphas.every((alpha) => alpha >= 0), 'The fade must not start below zero');
  assert(engine.times.every((t) => t >= 0), 'A scene is never drawn before its start');
}

// „Reducerea mișcării” pornită și oprită cu aplicația deschisă.
{
  const engine = start({ phone: true });
  engine.run(3000);
  engine.setReduced(true);
  engine.run(60000);
  assert(engine.idle());
  engine.show('alta');
  assert.equal(engine.steps.at(-1), 0, 'A still picture does not move the clouds');
  const drawn = engine.times.length;
  engine.setReduced(false);
  engine.run(100);
  assert(engine.times.length > drawn, 'The animation comes back by itself');
  assert(engine.times.slice(drawn).every((t) => t >= 0 && t < 200), 'The new scene starts from its beginning');
  assert(engine.times.at(-1) > 50, 'The new scene moves at once, it does not wait out the pause');
}

// Pe un telefon foarte lent, cadrele rare nu se confundă cu o pauză: scena înaintează.
{
  const engine = start({ phone: true, step: 400 });
  engine.run(4000);
  engine.show('alta');
  engine.run(8000);
  assert(engine.times.at(-1) > 1400, 'The new scene must finish its fade on a very slow phone');
}

// O imagine de fundal sosită după ce scena s-a oprit se desenează.
{
  const engine = start({ phone: true });
  engine.show(vm.runInNewContext(`${source.match(/const BACKDROP_FOR_SCENE = [^]*?};/)[0]} Object.keys(BACKDROP_FOR_SCENE)[0]`));
  engine.run(30000);
  assert(engine.idle());
  const drawn = engine.times.length;
  engine.images.at(-1).onload();
  engine.run(100);
  assert(engine.times.length > drawn, 'A late backdrop is drawn');
}

// Orice mișcare adunată cadru cu cadru ține cont de timpul trecut.
const moves = source.match(/\b[cb]\.x\s*\+=[^;]*;/g);
assert(moves.length >= 6);
for (const move of moves) assert.match(move, /frameStep/, move);

const still = start({ phone: true, reduced: true });
assert.equal(still.times.length, 1);
still.touch();
assert(still.idle(), 'Reduced motion never animates');
still.resize();
assert.equal(still.times.length, 2);
console.log('Scene engine: frame cap, idle stop, smooth resume, speed and reduced motion checked.');
