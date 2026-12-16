// „+XXX azi” în clasament: rulează migrațiile pe PostgreSQL local (PGlite), fără acces la producție.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, 'supabase', file), 'utf8');
const MIGRATION = '20261216_01_points_today.sql';
const id = n => `00000000-0000-4000-8000-00000000000${n}`;
const [ANA, BOB, CRIS, DAN, EVA] = [1, 2, 3, 4, 5].map(id);

async function main() {
  const db = new PGlite();
  const scalar = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0])[0];
  // Evenimente istorice, cu ora serverului aleasă de test (triggerele ar pune now()).
  const history = async (user, page, when) => {
    await db.exec('alter table public.events disable trigger user');
    await db.query(`insert into public.events(user_id,verse_ref,chosen,answer,correct,cycle,page_index,page_size,chapter_ref,chapter_size,created_at,recorded_at)
      select $1::uuid,verse_ref,answer,answer,true,0,page_index,page_size,chapter_ref,chapter_size,${when},${when}
      from public.verse_answers where page_index=$2`, [user, page]);
    await db.exec('alter table public.events enable trigger user');
  };
  const recalc = user => db.query('select public.recalculate_score_for_user($1)', [user]);
  const board = async () => {
    await db.exec('set role authenticated');
    try {
      const { rows } = await db.query('select * from public.get_public_leaderboard(1000, 0)');
      return Object.fromEntries(rows.map(r => [r.user_id, r]));
    } finally { await db.exec('reset role'); }
  };
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$
        select jsonb_build_object('email','reader@test.com') $$;
      grant usage on schema auth, public to anon, authenticated;
      grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
      alter default privileges in schema public grant execute on functions to anon, authenticated;`);
    const source = fs.readFileSync(path.join(ROOT, 'scripts/build-apply-all.js'), 'utf8');
    const files = [...source.match(/const FILES = \[([^]*?)\];/)[1].matchAll(/"([^"]+\.sql)"/g)].map(m => m[1]);
    assert(files.includes(MIGRATION), 'Migrația trebuie să fie în apply_all');
    for (const file of files.slice(0, files.indexOf(MIGRATION))) await db.exec(read(file));
    for (const [user, name] of [[ANA, 'Ana'], [BOB, 'Bob'], [CRIS, 'Cris'], [DAN, 'Dan'], [EVA, 'Eva']]) {
      await db.query('insert into auth.users values ($1,$2,$3)', [user, `${name}@test.com`, { username: name }]);
    }
    const pageSize = await scalar('select count(*)::int from public.verse_answers where page_index=0');
    const pagePoints = async page => await scalar('select count(*)::int*10+20 from public.verse_answers where page_index=$1', [page]);

    // --- ziua instalării: ieri + azi, înainte de migrație
    await history(ANA, 0, "now() - interval '2 days'");
    await history(ANA, 1, 'now()');
    await history(BOB, 0, "now() - interval '2 days'");
    await recalc(ANA); await recalc(BOB);
    await db.query('update public.scores set baseline_points=500 where user_id=$1', [ANA]);
    await recalc(ANA);
    const before = (await db.query('select user_id,points from public.scores order by 1')).rows;
    await db.exec(read(MIGRATION));
    await db.exec(read(MIGRATION)); // idempotentă
    assert.deepEqual((await db.query('select user_id,points from public.scores order by 1')).rows, before, 'Totalurile nu se schimbă');
    let b = await board();
    assert.equal(b[ANA].points_today, await pagePoints(1), 'Completarea vede punctele de azi dinainte de migrație');
    assert.equal(b[BOB].points_today, 0, 'Cine nu a citit azi are 0');

    // --- prima citire a zilei, apoi al doilea dispozitiv
    await history(BOB, 1, 'now()'); await recalc(BOB);
    assert.equal((await board())[BOB].points_today, await pagePoints(1));
    await history(BOB, 2, 'now()'); await recalc(BOB); await recalc(BOB);
    b = await board();
    assert.equal(b[BOB].points_today, await pagePoints(1) + await pagePoints(2), 'Al doilea dispozitiv se adună, nu repornește ziua');

    // --- a doua zi: valorile de ieri nu mai apar ca azi; prima citire repornește numărătoarea
    await db.query('update public.scores set day_start_date = day_start_date - 1 where user_id=$1', [BOB]);
    assert.equal((await board())[BOB].points_today, 0, 'Punctele de ieri nu sunt de azi');
    await history(BOB, 3, 'now()'); await recalc(BOB);
    assert.equal((await board())[BOB].points_today, await pagePoints(3));

    // --- cont nou, prin INSERT real (triggere), în două tranșe ca de pe două dispozitive
    const rows = (await db.query('select verse_ref,answer from public.verse_answers where page_index=0 order by ordinal')).rows;
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [CRIS]);
    await db.exec('set role authenticated');
    await db.query("select public.set_reading_category('grades_4_5')");
    for (const [i, r] of rows.entries()) {
      await db.query('insert into public.events(verse_ref,chosen,cycle,client_event_id) values ($1,$2,0,$3)', [r.verse_ref, r.answer, `d${i % 2}-${i}`]);
    }
    await db.exec('reset role');
    b = await board();
    assert.equal(b[CRIS].points, pageSize * 10 + 20);
    assert.equal(b[CRIS].points_today, b[CRIS].points, 'Cont nou: tot totalul e de azi');

    // --- bonusul de 7 zile intră la „azi”
    const chapterPages = (await db.query(`select array_agg(distinct page_index) p from public.verse_answers
      where chapter_ref is not null group by chapter_ref order by min(ordinal) limit 7`)).rows.map(r => r.p);
    for (const [i, pages] of chapterPages.entries()) {
      if (i === 6) await recalc(DAN).then(() => db.query('update public.scores set day_start_date = day_start_date - 1 where user_id=$1', [DAN]));
      for (const page of pages) await history(DAN, page, i === 6 ? 'now()' : `now() - interval '${6 - i} days'`);
    }
    await recalc(DAN);
    b = await board();
    const last = await scalar('select count(*)::int*10 from public.verse_answers where page_index = any($1)', [chapterPages[6]]) + chapterPages[6].length * 20;
    assert.equal(b[DAN].points_today, 2000 + last, 'Bonusul de 2000 se vede în ziua în care e câștigat');

    // Aceeași zi, dar ca zi de instalare: completarea trebuie să dea același rezultat ca numărătoarea normală.
    await db.query('update public.scores set day_start_date=null, day_start_points=null where user_id=$1', [DAN]);
    await db.exec(read(MIGRATION));
    assert.equal((await board())[DAN].points_today, 2000 + last, 'Completarea și numărătoarea normală coincid');

    // --- scădere de puncte (corectură): niciodată negativ
    await db.query('update public.scores set points = 0 where user_id=$1', [DAN]);
    assert.equal((await board())[DAN].points_today, 0);

    // --- granița zilei, iarna și vara (UTC+2 / UTC+3)
    for (const [at, day] of [['2026-12-16 00:59:59+00', '2026-12-15'], ['2026-12-16 01:00:00+00', '2026-12-16'],
      ['2026-07-10 23:59:59+00', '2026-07-10'], ['2026-07-11 00:00:00+00', '2026-07-11']]) {
      assert.equal(await scalar('select public.reading_day($1::timestamptz)::text', [at]), day, at);
    }

    // --- drepturi, cu privilegiile implicite Supabase
    const can = (role, fn) => scalar('select has_function_privilege($1,$2,$3)', [role, `public.${fn}`, 'execute']);
    assert.equal(await can('authenticated', 'get_public_leaderboard(integer,integer)'), true);
    assert.equal(await can('anon', 'get_public_leaderboard(integer,integer)'), false);
    for (const role of ['anon', 'authenticated']) {
      assert.equal(await can(role, 'recalculate_score_for_user(uuid,text)'), false);
      assert.equal(await can(role, 'reading_day(timestamptz)'), false);
      assert.equal(await scalar("select has_table_privilege($1,'public.scores','update')", [role]), false);
    }
    console.log('Points today: install-day backfill, new day, two devices, new account, streak bonus, 03:00 boundary and privileges OK.');
  } finally { await db.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
