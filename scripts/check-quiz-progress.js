// Harta întrebărilor: opririle acoperă toate întrebările, iar migrarea (PGlite, fără producție)
// lasă fiecare cont să vadă și să adauge doar rândurile lui.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const P = require('../js/flashcard-progress.js');
const F = require('../js/flashcards.js');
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
  } finally { await db.close(); }
  console.log('Harta întrebărilor: opriri și reguli de acces, ok');
}
main().catch(e => { console.error(e); process.exit(1); });
