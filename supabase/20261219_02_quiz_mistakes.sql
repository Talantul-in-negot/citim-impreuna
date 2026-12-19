-- Greșelile de la Întrebări, pe cont: ce întrebare, ce a ales și când.
-- Doar se adaugă: contul își vede și își adaugă rândurile lui; nu poate modifica sau șterge.
-- Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

create table if not exists public.quiz_mistakes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null check (question_id ~ '^[a-z0-9-]{1,40}$'),
  chosen text not null check (char_length(chosen) between 1 and 300),
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id, answered_at)
);

alter table public.quiz_mistakes enable row level security;
drop policy if exists quiz_mistakes_select_own on public.quiz_mistakes;
create policy quiz_mistakes_select_own on public.quiz_mistakes
  for select to authenticated using (user_id = auth.uid());
drop policy if exists quiz_mistakes_insert_own on public.quiz_mistakes;
create policy quiz_mistakes_insert_own on public.quiz_mistakes
  for insert to authenticated with check (user_id = auth.uid());

revoke all on table public.quiz_mistakes from public, anon, authenticated;
grant select on table public.quiz_mistakes to authenticated;
grant insert (user_id, question_id, chosen, answered_at) on table public.quiz_mistakes to authenticated;

commit;
