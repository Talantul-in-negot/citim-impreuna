// Fundalul animat: se oprește când nu se atinge nimic, pornește la atingere fără
// salt și merge la fel de repede oricâte cadre se desenează.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/scenes.js'), 'utf8');

function start({ phone, reduced = false }) {
  let now = 1000, queued = null;
  const listeners = {}, times = [], steps = [];
  const on = (name, fn) => { (listeners[name] ||= []).push(fn); };
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
  const canvas = { getContext: () => ctx };
  const context = {
    window: {
      innerWidth: 375, innerHeight: 812, devicePixelRatio: 2, addEventListener: on,
      matchMedia: (query) => ({ matches: query.includes('coarse') ? phone : reduced }),
    },
    document: { hidden: false, getElementById: () => canvas, addEventListener: on },
    performance: { now: () => now }, Image: class {},
    requestAnimationFrame: (fn) => { assert.equal(queued, null, 'Only one animation loop'); queued = fn; },
    times, steps,
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  vm.runInContext("globalThis.scene = { id: 'test', init: () => ({}), draw: (c, w, h, t) => { times.push(t); steps.push(frameStep); } }; SceneEngine.show(scene);", context);
  const run = (ms) => {
    for (const end = now + ms; now < end;) { now += 1000 / 60; const fn = queued; queued = null; fn?.(now); }
  };
  return { run, times, steps, idle: () => queued === null, touch: () => listeners.pointerdown.forEach((fn) => fn()), resize: () => listeners.resize.forEach((fn) => fn()) };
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
  assert(next - before < 100, 'The scene continues where it stopped');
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

const still = start({ phone: true, reduced: true });
assert.equal(still.times.length, 1);
still.touch();
assert(still.idle(), 'Reduced motion never animates');
still.resize();
assert.equal(still.times.length, 2);
console.log('Scene engine: frame cap, idle stop, smooth resume, speed and reduced motion checked.');
