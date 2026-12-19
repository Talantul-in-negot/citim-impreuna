-- Repetarea din istoric: la ce întrebare a răspuns contul și când, ca să continue de unde a rămas.
-- Doar se adaugă: contul își vede și își adaugă rândurile lui; nu poate modifica sau șterge.
-- Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

create table if not exists public.quiz_reviews (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null check (question_id ~ '^[a-z0-9-]{1,40}$'),
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id, answered_at)
);

alter table public.quiz_reviews enable row level security;
drop policy if exists quiz_reviews_select_own on public.quiz_reviews;
create policy quiz_reviews_select_own on public.quiz_reviews
  for select to authenticated using (user_id = auth.uid());
drop policy if exists quiz_reviews_insert_own on public.quiz_reviews;
create policy quiz_reviews_insert_own on public.quiz_reviews
  for insert to authenticated with check (user_id = auth.uid());

revoke all on table public.quiz_reviews from public, anon, authenticated;
grant select on table public.quiz_reviews to authenticated;
grant insert (user_id, question_id, answered_at) on table public.quiz_reviews to authenticated;

commit;
