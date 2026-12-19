-- Întrebările stau într-un fișier privat (bucket quiz-private, intrebari.json), pe care îl
-- citește orice cont cu cel puțin 100.000 de puncte (același prag ca în aplicație).
-- Punctele se scriu numai din funcțiile serverului; contul își vede doar rândul lui din scores.
-- Fișierul se încarcă din Dashboard > Storage > quiz-private. Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

insert into storage.buckets (id, name, public) values ('quiz-private', 'quiz-private', false)
  on conflict (id) do update set public = false;
drop policy if exists quiz_private_read on storage.objects;
create policy quiz_private_read on storage.objects
  for select to authenticated using (
    bucket_id = 'quiz-private'
    and exists (select 1 from public.scores s where s.user_id = auth.uid() and s.points >= 100000)
  );

commit;
