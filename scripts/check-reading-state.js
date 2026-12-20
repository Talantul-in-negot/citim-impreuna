// get_reading_position() și get_reading_days() (20261221_01) trebuie să dea
// aceleași rezultate ca logica din js/app.js aplicată pe tot istoricul.
// Rulează pe PostgreSQL local (PGlite), fără acces la producție.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { PGlite } = require(process.env.CI_PGLITE_MODULE || '@electric-sql/pglite');

const ROOT = path.join(__dirname, '..');
const read = (...file) => fs.readFileSync(path.join(ROOT, ...file), 'utf8');
const app = read('js', 'app.js');
const pick = (pattern, label) => {
  const match = app.match(pattern);
  assert.ok(match, `${label} not found`);
  return match[0];
};
const MIGRATION = '20261221_01_reading_state.sql';
const A = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';

async function main() {
  const db = new PGlite();
  const rows = async (sql, args = []) => (await db.query(sql, args)).rows;
  const scalar = async (sql, args = []) => Object.values((await rows(sql, args))[0])[0];
  async function asUser(id, run) {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    await db.exec('set role authenticated');
    try { return await run(); }
    finally { await db.exec('reset role'); }
  }
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$
        select jsonb_build_object('email','reader@citim.app','user_metadata',jsonb_build_object('username','Reader')) $$;
      grant usage on schema auth, public to anon, authenticated;
      grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
      alter default privileges in schema public grant execute on functions to anon, authenticated;`);
    const files = [...read('scripts', 'build-apply-all.js').match(/const FILES = \[([^]*?)\];/)[1]
      .matchAll(/"([^"]+\.sql)"/g)].map((m) => m[1]);
    assert.ok(files.includes(MIGRATION), 'The migration must be part of apply_all.sql');
    for (const file of files) await db.exec(read('supabase', file));
    await db.exec(read('supabase', MIGRATION)); // repetabilă

    await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3),($4,$5,$3)',
      [A, 'a@citim.app', { category_id: 'grades_2_3' }, B, 'b@citim.app']);

    // Istoric scris direct: parcurs vechi, zile cu capitol întreg sau neterminat,
    // granița de 03:00 (vară și iarnă) și o greșeală în parcursul curent.
    const verses = await rows('select verse_ref,page_index,page_size,chapter_ref,chapter_size,answer from public.verse_answers order by ordinal limit 200');
    const chapters = [...new Set(verses.map((v) => v.chapter_ref))];
    const of = (chapter) => verses.filter((v) => v.chapter_ref === chapter);
    await db.exec('alter table public.events disable trigger user');
    const add = async (user, list, at, { cycle = 1, correct = true } = {}) => {
      for (const v of list) {
        await db.query(`insert into public.events(user_id,verse_ref,chosen,answer,correct,cycle,page_index,page_size,chapter_ref,chapter_size,recorded_at,created_at,epistle_revision)
          values ($1,$2,'x',$3,$4,$5,$6,$7,$8,$9,$10,$10,0)`,
          [user, v.verse_ref, v.answer, correct, cycle, v.page_index, v.page_size, v.chapter_ref, v.chapter_size, at]);
      }
    };
    await add(A, of(chapters[0]), '2026-03-01T10:00:00Z', { cycle: 0 });
    await add(A, of(chapters[1]), '2026-07-10T23:30:00Z', { cycle: 0 });       // 02:30 local: ziua de 10
    await add(A, of(chapters[0]), '2026-07-12T00:30:00Z');                     // 03:30 local: ziua de 12
    await add(A, of(chapters[1]).slice(1), '2026-07-13T12:00:00Z');            // capitol neterminat
    await add(A, of(chapters[1]).slice(0, 1), '2026-07-13T11:00:00Z', { correct: false });
    await add(A, of(chapters[1]).slice(1, 3), '2026-07-13T13:00:00Z');         // repetări
    await add(B, of(chapters[2]), '2026-07-14T12:00:00Z', { cycle: 0 });       // alt cont
    await db.exec('alter table public.events enable trigger user');
    await db.query(`insert into public.scores(user_id,points,baseline_points,baseline_at,current_cycle)
      values ($1,0,0,'2026-03-05T00:00:00Z',1)`, [A]);

    const position = await asUser(A, () => scalar('select public.get_reading_position()'));
    const days = await asUser(A, () => scalar('select public.get_reading_days()'));
    const all = (await rows('select verse_ref,correct,cycle,epistle_revision,chapter_ref,chapter_size,recorded_at,created_at from public.events where user_id=$1', [A]))
      .map((e) => ({ ...e, recorded_at: e.recorded_at.toISOString(), created_at: e.created_at.toISOString() }));

    // Zilele: aceleași ca în calculateReadingStreak pe tot istoricul.
    const context = { Intl, Date };
    vm.createContext(context);
    vm.runInContext(`${pick(/function readingDayNumber\([^]*?\n}/, 'readingDayNumber')}
      ${pick(/function streakFromDays\([^]*?\n}/, 'streakFromDays')}
      ${pick(/function calculateReadingStreak\([^]*?\n}/, 'calculateReadingStreak')}`, context);
    const expectedDays = [...context.calculateReadingStreak(all, '2026-03-05T00:00:00Z').qualifyingDays].sort((a, b) => a - b);
    assert.deepEqual(days.days, expectedDays);
    assert.equal(expectedDays.length, 2, 'The fixture covers the 03:00 boundary and the baseline');

    // Poziția: doar parcursul curent, un rând pe verset și rezultat, cu prima oră.
    assert.equal(position.cycle, 1);
    assert.ok(position.events.every((e) => e.cycle === 1), 'Older cycles are not sent');
    const key = (e) => `${e.verse_ref}|${e.correct}`;
    const current = all.filter((e) => e.cycle === 1);
    assert.deepEqual(position.events.map(key).sort(), [...new Set(current.map(key))].sort());
    for (const event of position.events) {
      const first = Math.min(...current.filter((e) => key(e) === key(event)).map((e) => Date.parse(e.created_at)));
      assert.equal(Date.parse(event.created_at), first);
    }
    const next = await scalar('select public.next_reading_page($1,1)', [A]);
    assert.equal(await scalar('select page_index from public.verse_answers where verse_ref=$1', [position.next_ref]), next,
      'next_ref lies on the page the server will accept');

    // Alt cont vede doar datele lui; cont fără scor primește null la zile.
    const other = await asUser(B, () => scalar('select public.get_reading_position()'));
    assert.equal(other.cycle, 0);
    assert.deepEqual(other.events.map((e) => e.verse_ref).sort(), of(chapters[2]).map((v) => v.verse_ref).sort());
    assert.equal(await asUser(B, () => scalar('select public.get_reading_days()')), null);

    // Cererea aplicației (return=representation) trece de regulile tabelului, iar
    // rândurile ignorate de trigger lipsesc din răspuns.
    const page = verses.filter((v) => v.page_index === next);
    const solved = of(chapters[0])[0];
    const id = (n) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
    const send = (list) => asUser(A, () => rows(`insert into public.events(user_id,user_name,verse_ref,answer,chosen,correct,cycle,epistle_revision,page_index,page_size,chapter_ref,chapter_size,client_event_id)
      select $1,'Reader',v->>'verse_ref',v->>'answer',v->>'answer',true,1,0,(v->>'page_index')::int,(v->>'page_size')::int,v->>'chapter_ref',(v->>'chapter_size')::int,(v->>'id')::uuid
      from jsonb_array_elements($2::jsonb) v on conflict (client_event_id) do nothing returning client_event_id`, [A, JSON.stringify(list)]));
    const open = page.filter((v) => !current.some((e) => e.correct && e.verse_ref === v.verse_ref));
    assert.ok(open.length > 0);
    assert.equal((await send([{ ...solved, id: id(0) }])).length, 0, 'An already solved verse is ignored');
    assert.equal((await send(open.map((v, i) => ({ ...v, id: id(i + 1) })))).length, open.length, 'Saved verses are returned');

    // Fără cont nu se poate apela.
    await db.exec('set role anon');
    await assert.rejects(() => db.query('select public.get_reading_position()'), /permission denied/);
    await assert.rejects(() => db.query('select public.get_reading_days()'), /permission denied/);
    await db.exec('reset role');

    console.log('Reading state: server position and reading days match the full-history calculation; own data only.');
  } finally { await db.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
