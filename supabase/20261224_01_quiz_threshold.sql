-- Întrebările se deschid de la 50.000 de puncte (înainte 100.000; același prag ca MIN_POINTS din js/flashcards.js).
-- Schimbă doar cine poate citi fișierul privat. Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

drop policy if exists quiz_private_read on storage.objects;
create policy quiz_private_read on storage.objects
  for select to authenticated using (
    bucket_id = 'quiz-private'
    and exists (select 1 from public.scores s where s.user_id = auth.uid() and s.points >= 50000)
  );

commit;
