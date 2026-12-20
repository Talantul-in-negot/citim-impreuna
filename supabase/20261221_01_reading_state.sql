-- Reluarea lecturii și streakul fără descărcarea întregului istoric.
-- Aplicația veche nu folosește aceste funcții, iar cea nouă revine la istoric
-- dacă lipsesc, deci ordinea „migrare, apoi publicare” nu e obligatorie.
-- Doar citire: nu schimbă date, punctaj sau reguli. Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

-- Parcursul curent, pe scurt: câte un rând pe verset și rezultat (cu prima oră,
-- ca aplicația să știe dacă pagina a avut o greșeală) și un verset de pe pagina
-- pe care serverul o va accepta, după aceeași regulă ca la inserare.
create or replace function public.get_reading_position()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with me as (
    select auth.uid() as user_id,
      coalesce((select s.current_cycle from public.scores s where s.user_id = auth.uid()), 0) as cycle
  ),
  -- O singură dată: pusă direct în filtru ar putea fi recalculată pentru fiecare verset.
  nxt as materialized (
    select public.next_reading_page(me.user_id, me.cycle) as page from me
  )
  select jsonb_build_object(
    'cycle', me.cycle,
    'next_ref', (
      select v.verse_ref from public.verse_answers v join nxt on v.page_index = nxt.page
      order by v.verse_ref limit 1
    ),
    'events', coalesce((
      select jsonb_agg(t) from (
        select e.verse_ref, e.correct, coalesce(e.cycle, 0) as cycle,
          coalesce(e.epistle_revision, 0) as epistle_revision, min(e.created_at) as created_at
        from public.events e
        where e.user_id = me.user_id and coalesce(e.cycle, 0) = me.cycle
        group by 1, 2, 3, 4
      ) t
    ), '[]'::jsonb)
  )
  from me where me.user_id is not null;
$$;

-- Zilele de citire (03:00, ora României, ca reading_day) în care s-a terminat
-- cel puțin un capitol, ca număr de zile de la 1970-01-01. Null fără scor.
create or replace function public.get_reading_days()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('days', coalesce((
    select jsonb_agg(d.day order by d.day) from (
      select distinct public.reading_day(e.recorded_at) - date '1970-01-01' as day
      from public.events e
      where e.user_id = s.user_id and e.correct is true
        and e.chapter_ref is not null and e.chapter_size > 0
        and e.recorded_at > coalesce(s.baseline_at, 'epoch'::timestamptz)
      group by public.reading_day(e.recorded_at), e.chapter_ref
      having count(distinct e.verse_ref) >= max(e.chapter_size)
    ) d
  ), '[]'::jsonb))
  from public.scores s where s.user_id = auth.uid();
$$;

revoke all on function public.get_reading_position() from public, anon;
revoke all on function public.get_reading_days() from public, anon;
grant execute on function public.get_reading_position() to authenticated;
grant execute on function public.get_reading_days() to authenticated;

commit;
