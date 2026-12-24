const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ReadingPath = require('../js/reading-path');
const { loadVerses } = require('./build-answer-key');
const { loadEpistles } = require('./build-epistle-answer-key');
const { buildChapterPages } = require('../js/pagination');
const source = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const common = loadVerses();
const epistles = loadEpistles();
for (const category of ReadingPath.categories) {
  const pages = buildChapterPages(ReadingPath.buildVerses(category.id, common, epistles));
  const elements = [];
  const element = () => ({style:{}, events:{}, children:[],
    appendChild(child) { this.children.push(child); },
    addEventListener(name, handler) { this.events[name] = handler; },
  });
  const context = {
    PAGES:pages, totalPages:pages.length, page:323, cycle:4, score:1234,
    categorySaving:false, hasReadingCategory:() => true, icon:() => '',
    solvedThisCycle:new Set(Array.from({length:324}, (_, i) => i)),
    correctThisCycle:new Set(common.map(verse => verse.ref)), creditedThisCycle:new Set(),
    save:() => {}, saveSolvedThisCycle:() => {},
    renderPage:() => { context.renderedRef = pages[context.page][0].ref; },
    document:{createElement:() => { const node=element(); elements.push(node); return node; }},
    el:{progress:{},cheer:{},checkBtn:{},nextBtn:{},container:element()},
  };
  vm.createContext(context);
  for (const name of ['firstUnsolvedPage', 'nextUnsolvedPageAfter', 'nextPage', 'showFinal']) {
    vm.runInContext(source.match(new RegExp(`function ${name}\\([^]*?\\n}`))[0], context);
  }
  assert.equal(pages[323].at(-1).ref, '2 Samuel 24:25');
  context.nextPage();
  assert.equal(context.page, 324);
  assert.equal(context.renderedRef, epistles[category.epistle][0].ref);
  assert.equal(context.cycle, 4, 'Samuel completion must not reset the client cycle');
  context.page = pages.length - 1;
  context.nextPage();
  assert.equal(context.cycle, 4, 'An unanswered epistle page cannot finish the cycle');
  context.solvedThisCycle = new Set(pages.map((_, i) => i));
  context.nextPage();
  assert.equal(context.cycle, 5);
  assert.equal(context.page, 0);
  assert.equal(context.solvedThisCycle.size, 0);
  const restart = elements.find(node => node.textContent === 'Reia de la început');
  assert(restart, 'Show the normal restart button after the epistle');
  restart.events.click();
  assert.equal(context.renderedRef, '1 Samuel 1:1');
  console.log(`Browser logic verified: ${category.label}, ${pages.length} pages, ${epistles[category.epistle][0].ref} -> restart.`);
}

// „Primii pași” (capitolele 1–3) și „Ai rămas la…”: cine le vede și cine nu.
{
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/app.js'), 'utf8').replace(/\r\n/g, '\n');
  const take = (name) => src.match(new RegExp(`function ${name}\\([^]*?\\n}`))[0];
  const refs = ['1 Samuel 1:1', '1 Samuel 1:6', '1 Samuel 3:1', '1 Samuel 4:1', '2 Samuel 1:1'];
  const ctx = { cycle: 0, page: 0, waiting: false, solvedThisCycle: new Set(), correctThisCycle: new Set(),
    PAGES: refs.map((ref) => [{ ref }]), totalPages: refs.length, waitingForProgress: () => ctx.waiting };
  require('node:vm').createContext(ctx);
  require('node:vm').runInContext('const FIRST_CHAPTERS = 3;' + ['firstStepsChapter', 'resumeChapter', 'chapterOfPage', 'nextUnsolvedPageAfter'].map(take).join('\n'), ctx);
  const see = (page, solved = [], cycle = 0, waiting = false) => {
    Object.assign(ctx, { page, cycle, waiting, solvedThisCycle: new Set(solved) });
    return [ctx.firstStepsChapter(), ctx.resumeChapter()];
  };
  const eq = require('node:assert/strict').deepEqual;
  eq(see(0), [1, ''], 'A new child sees chapter 1 and no resume place');
  eq(see(2, [0, 1]), [3, '1 Samuel 3']);
  eq(see(3, [0, 1, 2]), [0, '1 Samuel 4'], 'The card disappears after chapter 3');
  eq(see(4, [0, 1, 2, 3]), [0, '2 Samuel 1'], '2 Samuel 1 is not one of the first chapters');
  eq(see(1, [0, 2, 3]), [0, '1 Samuel 1'], 'A gap left behind does not turn an advanced reader into a beginner');
  eq(see(0, [], 1), [0, '1 Samuel 1'], 'Later rounds do not show it');
  eq(see(0, [], 0, true), [0, ''], 'Nothing is claimed before the place comes from the server');
  eq(see(4, [0, 1, 2, 3, 4]), [0, ''], 'A finished round has no resume place');
  console.log('First steps and resume place: shown only to the right readers.');
}
