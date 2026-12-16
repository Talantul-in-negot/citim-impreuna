-- Coloana „+XXX azi” din clasament.
-- `scores` reține totalul de la începutul zilei de citire (03:00, ora României, ca la streak);
-- punctele de azi = total - începutul zilei. Nu se mai citește `events` la afișarea clasamentului.
-- Rulează ÎNAINTE de publicarea aplicației. Sigur la rulări repetate.
--
-- ATENȚIE la migrațiile viitoare: dacă schimbi regulile de punctaj și recalculezi toate
-- conturile, diferența ar apărea ca puncte făcute azi. După recalculare rulează:
--   update public.scores set day_start_points = points, day_start_date = public.reading_day(now());
begin;
set local lock_timeout = '5s';

alter table public.scores
  add column if not exists day_start_points integer,
  add column if not exists day_start_date date;

create or replace function public.reading_day(p_at timestamptz)
returns date language sql stable set search_path = public, pg_temp as $$
  select ((p_at at time zone 'Europe/Bucharest') - interval '3 hours')::date;
$$;

-- Ca în 20261110_02, plus începutul zilei: la prima recalculare dintr-o zi nouă se
-- păstrează totalul de dinainte. Blocajul pe utilizator acoperă și două dispozitive simultan.
create or replace function public.recalculate_score_for_user(
  p_user_id uuid, p_user_name text default null
)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_score public.scores;
  v_name text;
  v_points integer;
  v_total_pages integer;
  v_today date := public.reading_day(now());
begin
  if p_user_id is null then return; end if;
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));
  select * into v_score from public.scores where user_id = p_user_id;
  v_score.baseline_points := coalesce(v_score.baseline_points, 0);
  v_score.baseline_at := coalesce(v_score.baseline_at, 'epoch'::timestamptz);
  v_score.current_cycle := coalesce(v_score.current_cycle, 0);
  if v_score.day_start_date is distinct from v_today then
    v_score.day_start_points := coalesce(v_score.points, 0);
    v_score.day_start_date := v_today;
  end if;
  select nullif(trim(raw_user_meta_data ->> 'username'), '') into v_name
    from auth.users where id = p_user_id;
  v_name := coalesce(nullif(trim(p_user_name), ''), v_name, v_score.user_name, 'Utilizator');
  v_points := public.compute_user_points(p_user_id, v_score.baseline_at);
  select count(*)::integer into v_total_pages from public.reading_route_pages(p_user_id);
  if v_total_pages > 0 and public.completed_page_count(
    p_user_id, v_score.current_cycle, v_score.baseline_at
  ) >= v_total_pages then
    v_score.current_cycle := v_score.current_cycle + 1;
  end if;
  insert into public.scores(user_id, user_name, points, baseline_points, baseline_at, current_cycle,
    updated_at, day_start_points, day_start_date)
  values (p_user_id, v_name, v_score.baseline_points + v_points, v_score.baseline_points,
    v_score.baseline_at, v_score.current_cycle, now(), v_score.day_start_points, v_score.day_start_date)
  on conflict (user_id) do update set
    user_name = excluded.user_name, points = excluded.points,
    current_cycle = excluded.current_cycle, updated_at = excluded.updated_at,
    day_start_points = excluded.day_start_points, day_start_date = excluded.day_start_date;
end;
$$;

-- Tipul returnat se schimbă, deci funcția trebuie recreată; drepturile se pun la loc mai jos.
-- Cine nu a citit azi are încă data veche în day_start_date, deci primește 0.
drop function if exists public.get_public_leaderboard(integer, integer);
create function public.get_public_leaderboard(
  p_limit integer default 5,
  p_offset integer default 0
)
returns table(user_id uuid, user_name text, points integer, points_today integer)
language sql
stable
security definer
set search_path = 'public', 'pg_temp'
as $function$
  select s.user_id, s.user_name::text, s.points::integer,
    case when s.day_start_date = public.reading_day(now())
      then greatest(0, s.points - coalesce(s.day_start_points, s.points)) else 0 end::integer
  from public.scores s
  join auth.users u on u.id = s.user_id
  where s.user_name is not null
    and lower(u.email) like '%@' || (
      case
        when lower(auth.jwt() ->> 'email') like '%@citim.app' then 'citim.app'
        else 'test.com'
      end
    )
  order by s.points desc, s.user_name asc, s.user_id asc
  limit greatest(1, least(coalesce(p_limit, 5), 1000))
  offset greatest(0, coalesce(p_offset, 0));
$function$;

revoke all on function public.get_public_leaderboard(integer, integer) from public, anon;
grant execute on function public.get_public_leaderboard(integer, integer) to authenticated;
revoke all on function public.recalculate_score_for_user(uuid, text) from public, anon, authenticated;
revoke all on function public.reading_day(timestamptz) from public, anon, authenticated;

-- Completare unică pentru ziua instalării: totalul de la 03:00, cu formula din
-- compute_user_points (20261024_01) aplicată doar evenimentelor sosite înainte de `p_until`.
create or replace function pg_temp.points_until(p_user_id uuid, p_baseline_at timestamptz, p_until timestamptz)
returns integer language sql stable as $$
  with ev as (
    select e.*, coalesce(e.cycle, 0) as cycle_number from public.events e
    where e.user_id = p_user_id and e.recorded_at > p_baseline_at and e.recorded_at < p_until
  ),
  first_correct as (
    select cycle_number, page_index, verse_ref, min(created_at) as first_correct_at
    from ev where correct is true group by 1, 2, 3
  ),
  page_requirements as (
    select cycle_number, page_index, max(page_size) as expected_answers
    from ev where page_index is not null and page_size is not null group by 1, 2
  ),
  completed_pages as (
    select r.cycle_number, r.page_index, max(f.first_correct_at) as completed_at
    from page_requirements r join first_correct f using (cycle_number, page_index)
    group by r.cycle_number, r.page_index, r.expected_answers
    having count(f.verse_ref) >= r.expected_answers
  ),
  clean_pages as (
    select 1 from completed_pages p where not exists (
      select 1 from ev w where w.cycle_number = p.cycle_number and w.page_index = p.page_index
        and w.correct is false and w.created_at < p.completed_at)
  ),
  qualifying_days as (
    select distinct reading_date from (
      select public.reading_day(recorded_at) as reading_date
      from ev where chapter_ref is not null and chapter_size is not null
      group by 1, chapter_ref
      having count(distinct verse_ref) filter (where correct is true) >= max(chapter_size)
    ) d
  ),
  streaks as (
    select count(*)::integer as day_count from (
      select reading_date - row_number() over (order by reading_date)::integer as streak_group
      from qualifying_days
    ) s group by streak_group
  )
  select ((select count(*) * 10 from first_correct) + (select count(*) * 20 from clean_pages)
    + coalesce((select sum((day_count / 7) * 2000) from streaks), 0))::integer;
$$;

update public.scores s
set day_start_points = coalesce(s.baseline_points, 0) + pg_temp.points_until(
      s.user_id, coalesce(s.baseline_at, 'epoch'::timestamptz), d.day_start),
    day_start_date = public.reading_day(now())
from (select (public.reading_day(now()) + time '03:00') at time zone 'Europe/Bucharest' as day_start) d
where s.day_start_date is distinct from public.reading_day(now())
  and exists (select 1 from public.events e where e.user_id = s.user_id and e.recorded_at >= d.day_start);

drop function pg_temp.points_until(uuid, timestamptz, timestamptz);

commit;
