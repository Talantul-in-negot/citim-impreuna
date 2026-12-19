// Harta întrebărilor: opririle acoperă toate întrebările, iar migrarea (PGlite, fără producție)
// lasă fiecare cont să vadă și să adauge doar rândurile lui.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const P = require('../js/flashcard-progress.js');
const F = require('../js/flashcards.js');
F.setCards(require('./quiz-cards.js'));
const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', '20261219_01_quiz_progress.sql'), 'utf8');
const ANA = '00000000-0000-4000-8000-000000000001';
const BOB = '00000000-0000-4000-8000-000000000002';

async function main() {
  const cards = F.CARDS;
  assert.deepEqual(cards.filter(c => P.stopOf(c.ref) < 0).map(c => c.id), [], 'fiecare întrebare are o oprire');
  const all = P.summary(cards, new Set(cards.map(c => c.id)));
  assert.equal(all.pct, 100);
  assert.equal(all.badge, 'Înțelept');
  assert.equal(all.stops.reduce((n, s) => n + s.total, 0), cards.length);
  const almost = P.summary(cards, new Set(cards.slice(1).map(c => c.id)));
  assert.equal(almost.pct, 99, 'fără o întrebare nu e 100%');
  assert.equal(P.summary(cards, new Set(['nu-exista'])).known, 0);

  const C = require('../js/flashcard-celebrate.js');
  const verses = ['1samuel', '2samuel'].flatMap(f => new Function(fs.readFileSync(path.join(__dirname, '..', 'js', `verses-${f}.js`), 'utf8') + `;return VERSES_${f.toUpperCase()}`)());
  verses.push(...Object.values(new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'verses-epistles.js'), 'utf8') + ';return EPISTLES')()).flat());
  const refs = [...Object.values(C.BADGE), ...C.STOP, ...C.CHEER].map(x => x.ref);
  assert.equal(new Set(refs).size, refs.length, 'fiecare celebrare are versetul ei');
  assert.ok(C.CHEER.length >= Math.floor(cards.length / C.EVERY), 'un verset nou la fiecare prag');
  for (const item of [...Object.values(C.BADGE), ...C.STOP, ...C.CHEER]) assert.ok(C.verse(item, verses).length > 10, `verset lipsă: ${item.ref}`);
  assert.deepEqual(P.BADGES.map(b => b[1]), Object.keys(C.BADGE), 'fiecare insignă are celebrare');
  assert.equal(P.STOPS.length, C.STOP.length);
  const at = n => P.summary(cards, new Set(cards.slice(0, n).map(c => c.id)));
  assert.deepEqual(C.milestones(at(23), at(24)), []);
  assert.deepEqual(C.milestones(at(24), at(25)), [{ type: 'count', n: 25 }]);
  const first = Array.from({ length: cards.length }, (_, i) => i + 1).find(i => at(i).badge); // prima insignă (10%)
  assert.deepEqual(C.milestones(at(first - 1), at(first)), [{ type: 'badge', name: 'Păstor' }]);
  assert.deepEqual(C.milestones(at(first), at(first)), [], 'aceeași reușită nu se repetă');
  assert.ok(C.milestones(at(cards.length - 1), at(cards.length)).some(w => w.type === 'stop'));

  const db = new PGlite();
  const as = async (role, uid, query) => {
    await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid}', false)`);
    try { return (await db.query(query)).rows; } finally { await db.exec('reset role'); }
  };
  const insert = (uid, q) => `insert into public.quiz_progress(user_id,question_id) values ('${uid}','${q}') on conflict (user_id,question_id) do nothing`;
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      insert into auth.users values ('${ANA}'), ('${BOB}');`);
    await db.exec(sql);
    await db.exec(sql); // idempotentă
    await as('authenticated', ANA, insert(ANA, 'ist1-1-1'));
    await as('authenticated', ANA, insert(ANA, 'ist1-1-1'));
    assert.equal((await as('authenticated', ANA, 'select * from public.quiz_progress')).length, 1);
    assert.equal((await as('authenticated', BOB, 'select * from public.quiz_progress')).length, 0);
    await assert.rejects(as('authenticated', BOB, insert(ANA, 'ist1-1-2')), /row-level security/);
    await assert.rejects(as('authenticated', ANA, insert(ANA, 'NU <b>')), /check constraint/);
    await assert.rejects(as('authenticated', ANA, 'delete from public.quiz_progress'), /permission denied/);
    await assert.rejects(as('authenticated', ANA, "update public.quiz_progress set question_id='x'"), /permission denied/);
    await assert.rejects(as('anon', '', 'select * from public.quiz_progress'), /permission denied/);
    await db.query(`delete from auth.users where id='${ANA}'`);
    assert.equal((await db.query('select * from public.quiz_progress')).rows.length, 0, 'ștergerea contului șterge progresul');
    const miss = fs.readFileSync(path.join(__dirname, '..', 'supabase', '20261219_02_quiz_mistakes.sql'), 'utf8');
    await db.exec(`insert into auth.users values ('${ANA}')`);
    await db.exec(miss);
    await db.exec(miss); // idempotentă
    const wrong = (uid) => `insert into public.quiz_mistakes(user_id,question_id,chosen,answered_at) values ('${uid}','ist1-1-1','La Mitpa','2026-12-19T08:00:00Z') on conflict (user_id,question_id,answered_at) do nothing`;
    await as('authenticated', ANA, wrong(ANA));
    await as('authenticated', ANA, wrong(ANA));
    assert.equal((await as('authenticated', ANA, 'select * from public.quiz_mistakes')).length, 1);
    assert.equal((await as('authenticated', BOB, 'select * from public.quiz_mistakes')).length, 0);
    await assert.rejects(as('authenticated', BOB, wrong(ANA)), /row-level security/);
    await assert.rejects(as('authenticated', ANA, 'delete from public.quiz_mistakes'), /permission denied/);
    await assert.rejects(as('authenticated', ANA, "update public.quiz_mistakes set chosen='x'"), /permission denied/);
    await assert.rejects(as('anon', '', 'select * from public.quiz_mistakes'), /permission denied/);
    await db.query(`delete from auth.users where id='${ANA}'`);
    assert.equal((await db.query('select * from public.quiz_mistakes')).rows.length, 0, 'ștergerea contului șterge greșelile');
    const rev = fs.readFileSync(path.join(__dirname, '..', 'supabase', '20261219_03_quiz_reviews.sql'), 'utf8');
    await db.exec(`insert into auth.users values ('${ANA}')`);
    await db.exec(rev);
    await db.exec(rev); // idempotentă
    const seen = `insert into public.quiz_reviews(user_id,question_id,answered_at) values ('${ANA}','ist1-1-1','2026-12-19T09:00:00Z') on conflict (user_id,question_id,answered_at) do nothing`;
    await as('authenticated', ANA, seen);
    await as('authenticated', ANA, seen);
    assert.equal((await as('authenticated', ANA, 'select * from public.quiz_reviews')).length, 1);
    assert.equal((await as('authenticated', BOB, 'select * from public.quiz_reviews')).length, 0);
    await assert.rejects(as('authenticated', BOB, seen), /row-level security/);
    await assert.rejects(as('authenticated', ANA, 'delete from public.quiz_reviews'), /permission denied/);
    await assert.rejects(as('anon', '', 'select * from public.quiz_reviews'), /permission denied/);
  } finally { await db.close(); }
  console.log('Harta întrebărilor: opriri și reguli de acces, ok');
}

// Fișierul privat cu întrebări: îl citesc doar conturile cu 100.000 de puncte.
async function privateFile() {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create schema storage; create table storage.buckets(id text primary key, name text, public boolean);
      create table storage.objects(bucket_id text, name text); alter table storage.objects enable row level security;
      grant usage on schema auth, storage to anon, authenticated; grant select on storage.objects to anon, authenticated;
      create table public.scores(user_id uuid primary key references auth.users(id), points integer not null default 0);
      alter table public.scores enable row level security;
      create policy scores_select_own on public.scores for select to authenticated using (user_id = auth.uid());
      grant select on public.scores to authenticated;
      insert into auth.users values ('${ANA}'), ('${BOB}');
      insert into public.scores values ('${ANA}', 100000), ('${BOB}', 99999);`);
    const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase', '20261220_01_quiz_private.sql'), 'utf8');
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`insert into storage.objects values ('quiz-private', 'intrebari.json')`);
    const seen = async (role, uid) => {
      await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid}', false)`);
      try { return (await db.query('select name from storage.objects')).rows.length; } finally { await db.exec('reset role'); }
    };
    assert.equal(await seen('authenticated', ANA), 1, 'la 100.000 de puncte fișierul se citește');
    assert.equal(await seen('authenticated', BOB), 0, 'cu 99.999 de puncte nu se vede');
    assert.equal(await seen('anon', ''), 0, 'fără cont nu se vede');
    console.log('Întrebările private: numai de la 100.000 de puncte, ok');
  } finally { await db.close(); }
}

main().then(privateFile).catch(e => { console.error(e); process.exit(1); });
