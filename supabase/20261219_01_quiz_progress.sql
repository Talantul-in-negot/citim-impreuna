-- Harta întrebărilor: ce întrebări a nimerit fiecare cont, o singură dată.
-- Separat de punctajul din citit: nu atinge events sau scores.
-- Contul își vede și își adaugă doar rândurile lui; nu poate modifica sau șterge.
-- Răspunsul e verificat în aplicație, deci progresul e bun pentru insigne, nu pentru premii mari.
-- Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

create table if not exists public.quiz_progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null check (question_id ~ '^[a-z0-9-]{1,40}$'),
  first_correct_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

alter table public.quiz_progress enable row level security;
drop policy if exists quiz_progress_select_own on public.quiz_progress;
create policy quiz_progress_select_own on public.quiz_progress
  for select to authenticated using (user_id = auth.uid());
drop policy if exists quiz_progress_insert_own on public.quiz_progress;
create policy quiz_progress_insert_own on public.quiz_progress
  for insert to authenticated with check (user_id = auth.uid());

revoke all on table public.quiz_progress from public, anon, authenticated;
grant select on table public.quiz_progress to authenticated;
grant insert (user_id, question_id) on table public.quiz_progress to authenticated;

commit;
