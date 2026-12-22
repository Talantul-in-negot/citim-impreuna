-- 5 puncte pentru fiecare întrebare nimerită, o singură dată pe cont (primul răspuns corect).
-- Se acordă și pentru cele nimerite înainte de migrare; acelea nu apar ca puncte făcute azi.
-- Telefonul scrie direct în quiz_progress, deci primesc puncte doar codurile din quiz_questions:
-- coduri inventate nu aduc nimic. Un cod necunoscut nu e refuzat, ca să nu blocheze trimiterea
-- celorlalte din același pachet.
-- La întrebări noi: adaugă codurile lor în quiz_questions printr-o migrare nouă, altfel nu aduc puncte.
-- Rulează ÎNAINTE de publicarea aplicației. Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

create table if not exists public.quiz_questions (question_id text primary key);
alter table public.quiz_questions enable row level security;
revoke all on table public.quiz_questions from public, anon, authenticated;

insert into public.quiz_questions(question_id)
select id from regexp_split_to_table(trim('
ac1-1-1 ac1-1-2 ac1-1-3 ac1-1-4 ac1-1-5 ac1-1-6 ac1-10-1 ac1-10-2 ac1-10-3 ac1-10-4 ac1-10-5 ac1-10-6 ac1-2-1
ac1-2-2 ac1-2-3 ac1-2-4 ac1-2-5 ac1-2-6 ac1-3-1 ac1-3-2 ac1-3-3 ac1-3-4 ac1-3-5 ac1-3-6 ac1-4-1 ac1-4-2
ac1-4-3 ac1-4-4 ac1-4-5 ac1-4-6 ac1-5-1 ac1-5-2 ac1-5-3 ac1-5-4 ac1-5-5 ac1-5-6 ac1-6-1 ac1-6-2 ac1-6-3
ac1-6-4 ac1-6-5 ac1-6-6 ac1-7-1 ac1-7-2 ac1-7-3 ac1-7-4 ac1-7-5 ac1-7-6 ac1-8-1 ac1-8-2 ac1-8-3 ac1-8-4
ac1-8-5 ac1-8-6 ac1-9-1 ac1-9-2 ac1-9-3 ac1-9-4 ac1-9-5 ac1-9-6 ac2-1-1 ac2-1-2 ac2-1-3 ac2-1-4 ac2-1-5
ac2-1-6 ac2-10-1 ac2-10-2 ac2-10-3 ac2-10-4 ac2-10-5 ac2-10-6 ac2-2-1 ac2-2-2 ac2-2-3 ac2-2-4 ac2-2-5 ac2-2-6
ac2-3-1 ac2-3-2 ac2-3-3 ac2-3-4 ac2-3-5 ac2-3-6 ac2-4-1 ac2-4-2 ac2-4-3 ac2-4-4 ac2-4-5 ac2-4-6 ac2-5-1
ac2-5-2 ac2-5-3 ac2-5-4 ac2-5-5 ac2-5-6 ac2-6-1 ac2-6-2 ac2-6-3 ac2-6-4 ac2-6-5 ac2-6-6 ac2-7-1 ac2-7-2
ac2-7-3 ac2-7-4 ac2-7-5 ac2-7-6 ac2-8-1 ac2-8-2 ac2-8-3 ac2-8-4 ac2-8-5 ac2-8-6 ac2-9-1 ac2-9-2 ac2-9-3
ac2-9-4 ac2-9-5 ac2-9-6 ac3-1-1 ac3-1-2 ac3-1-3 ac3-1-4 ac3-1-5 ac3-1-6 ac3-10-1 ac3-10-2 ac3-10-3 ac3-10-4
ac3-10-5 ac3-10-6 ac3-2-1 ac3-2-2 ac3-2-3 ac3-2-4 ac3-2-5 ac3-2-6 ac3-3-1 ac3-3-2 ac3-3-3 ac3-3-4 ac3-3-5
ac3-3-6 ac3-4-1 ac3-4-2 ac3-4-3 ac3-4-4 ac3-4-5 ac3-4-6 ac3-5-1 ac3-5-2 ac3-5-3 ac3-5-4 ac3-5-5 ac3-5-6
ac3-6-1 ac3-6-2 ac3-6-3 ac3-6-4 ac3-6-5 ac3-6-6 ac3-7-1 ac3-7-2 ac3-7-3 ac3-7-4 ac3-7-5 ac3-7-6 ac3-8-1
ac3-8-2 ac3-8-3 ac3-8-4 ac3-8-5 ac3-8-6 ac3-9-1 ac3-9-2 ac3-9-3 ac3-9-4 ac3-9-5 ac3-9-6 ac4-1-1 ac4-1-2
ac4-1-3 ac4-1-4 ac4-1-5 ac4-1-6 ac4-10-1 ac4-10-2 ac4-10-3 ac4-10-4 ac4-10-5 ac4-10-6 ac4-2-1 ac4-2-2 ac4-2-3
ac4-2-4 ac4-2-5 ac4-2-6 ac4-3-1 ac4-3-2 ac4-3-3 ac4-3-4 ac4-3-5 ac4-3-6 ac4-4-1 ac4-4-2 ac4-4-3 ac4-4-4
ac4-4-5 ac4-4-6 ac4-5-1 ac4-5-2 ac4-5-3 ac4-5-4 ac4-5-5 ac4-5-6 ac4-6-1 ac4-6-2 ac4-6-3 ac4-6-4 ac4-6-5
ac4-6-6 ac4-7-1 ac4-7-2 ac4-7-3 ac4-7-4 ac4-7-5 ac4-7-6 ac4-8-1 ac4-8-2 ac4-8-3 ac4-8-4 ac4-8-5 ac4-8-6
ac4-9-1 ac4-9-2 ac4-9-3 ac4-9-4 ac4-9-5 ac4-9-6 ac5-1-1 ac5-1-2 ac5-1-3 ac5-1-4 ac5-1-5 ac5-1-6 ac5-2-1
ac5-2-2 ac5-2-3 ac5-2-4 ac5-2-5 ac5-2-6 ac5-3-1 ac5-3-2 ac5-3-3 ac5-3-4 ac5-3-5 ac5-3-6 ac5-4-1 ac5-4-2
ac5-4-3 ac5-4-4 ac5-4-5 ac5-4-6 ac5-5-1 ac5-5-2 ac5-5-3 ac5-5-4 ac5-5-5 ac5-5-6 bib1-1 bib1-10 bib1-11 bib1-12
bib1-13 bib1-14 bib1-15 bib1-16 bib1-17 bib1-18 bib1-19 bib1-2 bib1-20 bib1-21 bib1-22 bib1-23 bib1-24 bib1-25
bib1-26 bib1-27 bib1-28 bib1-29 bib1-3 bib1-30 bib1-31 bib1-32 bib1-33 bib1-34 bib1-35 bib1-36 bib1-37 bib1-38
bib1-39 bib1-4 bib1-40 bib1-41 bib1-42 bib1-43 bib1-44 bib1-45 bib1-46 bib1-47 bib1-48 bib1-49 bib1-5 bib1-50
bib1-51 bib1-52 bib1-53 bib1-54 bib1-55 bib1-56 bib1-57 bib1-58 bib1-59 bib1-6 bib1-60 bib1-61 bib1-62 bib1-63
bib1-64 bib1-65 bib1-66 bib1-67 bib1-68 bib1-69 bib1-7 bib1-70 bib1-71 bib1-72 bib1-73 bib1-74 bib1-75 bib1-76
bib1-77 bib1-78 bib1-79 bib1-8 bib1-80 bib1-81 bib1-82 bib1-83 bib1-84 bib1-85 bib1-86 bib1-87 bib1-88 bib1-89
bib1-9 bib1-90 bib1-91 bib1-92 bib1-93 bib1-94 bib2-1 bib2-10 bib2-100 bib2-101 bib2-102 bib2-103 bib2-104
bib2-105 bib2-106 bib2-107 bib2-108 bib2-109 bib2-11 bib2-110 bib2-111 bib2-112 bib2-113 bib2-114 bib2-115
bib2-116 bib2-117 bib2-118 bib2-119 bib2-12 bib2-120 bib2-121 bib2-122 bib2-123 bib2-124 bib2-125 bib2-126
bib2-127 bib2-128 bib2-129 bib2-13 bib2-130 bib2-131 bib2-132 bib2-14 bib2-15 bib2-16 bib2-17 bib2-18 bib2-19
bib2-2 bib2-20 bib2-21 bib2-22 bib2-23 bib2-24 bib2-25 bib2-26 bib2-27 bib2-28 bib2-29 bib2-3 bib2-30 bib2-31
bib2-32 bib2-33 bib2-34 bib2-35 bib2-36 bib2-37 bib2-38 bib2-39 bib2-4 bib2-40 bib2-41 bib2-42 bib2-43 bib2-44
bib2-45 bib2-46 bib2-47 bib2-48 bib2-49 bib2-5 bib2-50 bib2-51 bib2-52 bib2-53 bib2-54 bib2-55 bib2-56 bib2-57
bib2-58 bib2-59 bib2-6 bib2-60 bib2-61 bib2-62 bib2-63 bib2-64 bib2-65 bib2-66 bib2-67 bib2-68 bib2-69 bib2-7
bib2-70 bib2-71 bib2-72 bib2-73 bib2-74 bib2-75 bib2-76 bib2-77 bib2-78 bib2-79 bib2-8 bib2-80 bib2-81 bib2-82
bib2-83 bib2-84 bib2-85 bib2-86 bib2-87 bib2-88 bib2-89 bib2-9 bib2-90 bib2-91 bib2-92 bib2-93 bib2-94 bib2-95
bib2-96 bib2-97 bib2-98 bib2-99 geografie-1-1 geografie-1-2 geografie-1-3 geografie-1-4 geografie-1-5
geografie-1-6 geografie-10-1 geografie-10-2 geografie-10-3 geografie-10-4 geografie-10-5 geografie-10-6
geografie-2-1 geografie-2-2 geografie-2-3 geografie-2-4 geografie-2-5 geografie-2-6 geografie-3-1
geografie-3-2 geografie-3-3 geografie-3-4 geografie-3-5 geografie-3-6 geografie-4-1 geografie-4-2
geografie-4-3 geografie-4-4 geografie-4-5 geografie-4-6 geografie-5-1 geografie-5-2 geografie-5-3
geografie-5-4 geografie-5-5 geografie-5-6 geografie-6-1 geografie-6-2 geografie-6-3 geografie-6-4
geografie-6-5 geografie-6-6 geografie-7-1 geografie-7-2 geografie-7-3 geografie-7-4 geografie-7-5
geografie-7-6 geografie-8-1 geografie-8-2 geografie-8-3 geografie-8-4 geografie-8-5 geografie-8-6
geografie-9-1 geografie-9-2 geografie-9-3 geografie-9-4 geografie-9-5 geografie-9-6 geopsi1-1-1 geopsi1-1-2
geopsi1-1-3 geopsi1-1-4 geopsi1-1-5 geopsi1-1-6 geopsi1-10-1 geopsi1-10-2 geopsi1-10-3 geopsi1-10-4
geopsi1-10-5 geopsi1-10-6 geopsi1-2-1 geopsi1-2-2 geopsi1-2-3 geopsi1-2-4 geopsi1-2-5 geopsi1-2-6 geopsi1-3-1
geopsi1-3-2 geopsi1-3-3 geopsi1-3-4 geopsi1-3-5 geopsi1-3-6 geopsi1-4-1 geopsi1-4-2 geopsi1-4-3 geopsi1-4-4
geopsi1-4-5 geopsi1-4-6 geopsi1-5-1 geopsi1-5-2 geopsi1-5-3 geopsi1-5-4 geopsi1-5-5 geopsi1-5-6 geopsi1-6-1
geopsi1-6-2 geopsi1-6-3 geopsi1-6-4 geopsi1-6-5 geopsi1-6-6 geopsi1-7-1 geopsi1-7-2 geopsi1-7-3 geopsi1-7-4
geopsi1-7-5 geopsi1-7-6 geopsi1-8-1 geopsi1-8-2 geopsi1-8-3 geopsi1-8-4 geopsi1-8-5 geopsi1-8-6 geopsi1-9-1
geopsi1-9-2 geopsi1-9-3 geopsi1-9-4 geopsi1-9-5 geopsi1-9-6 ist1-1-1 ist1-1-2 ist1-1-3 ist1-1-4 ist1-1-5
ist1-1-6 ist1-10-1 ist1-10-2 ist1-10-3 ist1-10-4 ist1-10-5 ist1-10-6 ist1-2-1 ist1-2-2 ist1-2-3 ist1-2-4
ist1-2-5 ist1-2-6 ist1-3-1 ist1-3-2 ist1-3-3 ist1-3-4 ist1-3-5 ist1-3-6 ist1-4-1 ist1-4-2 ist1-4-3 ist1-4-4
ist1-4-5 ist1-4-6 ist1-5-1 ist1-5-2 ist1-5-3 ist1-5-4 ist1-5-5 ist1-5-6 ist1-6-1 ist1-6-2 ist1-6-3 ist1-6-4
ist1-6-5 ist1-6-6 ist1-7-1 ist1-7-2 ist1-7-3 ist1-7-4 ist1-7-5 ist1-7-6 ist1-8-1 ist1-8-2 ist1-8-3 ist1-8-4
ist1-8-5 ist1-8-6 ist1-9-1 ist1-9-2 ist1-9-3 ist1-9-4 ist1-9-5 ist1-9-6 ist2-1-1 ist2-1-2 ist2-1-3 ist2-1-4
ist2-1-5 ist2-1-6 ist2-10-1 ist2-10-2 ist2-10-3 ist2-10-4 ist2-10-5 ist2-10-6 ist2-2-1 ist2-2-2 ist2-2-3
ist2-2-4 ist2-2-5 ist2-2-6 ist2-3-1 ist2-3-2 ist2-3-3 ist2-3-4 ist2-3-5 ist2-3-6 ist2-4-1 ist2-4-2 ist2-4-3
ist2-4-4 ist2-4-5 ist2-4-6 ist2-5-1 ist2-5-2 ist2-5-3 ist2-5-4 ist2-5-5 ist2-5-6 ist2-6-1 ist2-6-2 ist2-6-3
ist2-6-4 ist2-6-5 ist2-6-6 ist2-7-1 ist2-7-2 ist2-7-3 ist2-7-4 ist2-7-5 ist2-7-6 ist2-8-1 ist2-8-2 ist2-8-3
ist2-8-4 ist2-8-5 ist2-8-6 ist2-9-1 ist2-9-2 ist2-9-3 ist2-9-4 ist2-9-5 ist2-9-6 ist3-1-1 ist3-1-2 ist3-1-3
ist3-1-4 ist3-1-5 ist3-1-6 ist3-10-1 ist3-10-2 ist3-10-3 ist3-10-4 ist3-10-5 ist3-10-6 ist3-2-1 ist3-2-2
ist3-2-3 ist3-2-4 ist3-2-5 ist3-2-6 ist3-3-1 ist3-3-2 ist3-3-3 ist3-3-4 ist3-3-5 ist3-3-6 ist3-4-1 ist3-4-2
ist3-4-3 ist3-4-4 ist3-4-5 ist3-4-6 ist3-5-1 ist3-5-2 ist3-5-3 ist3-5-4 ist3-5-5 ist3-5-6 ist3-6-1 ist3-6-2
ist3-6-3 ist3-6-4 ist3-6-5 ist3-6-6 ist3-7-1 ist3-7-2 ist3-7-3 ist3-7-4 ist3-7-5 ist3-7-6 ist3-8-1 ist3-8-2
ist3-8-3 ist3-8-4 ist3-8-5 ist3-8-6 ist3-9-1 ist3-9-2 ist3-9-3 ist3-9-4 ist3-9-5 ist3-9-6 ist4-1-1 ist4-1-2
ist4-1-3 ist4-1-4 ist4-1-5 ist4-1-6 ist4-10-1 ist4-10-2 ist4-10-3 ist4-10-4 ist4-10-5 ist4-10-6 ist4-2-1
ist4-2-2 ist4-2-3 ist4-2-4 ist4-2-5 ist4-2-6 ist4-3-1 ist4-3-2 ist4-3-3 ist4-3-4 ist4-3-5 ist4-3-6 ist4-4-1
ist4-4-2 ist4-4-3 ist4-4-4 ist4-4-5 ist4-4-6 ist4-5-1 ist4-5-2 ist4-5-3 ist4-5-4 ist4-5-5 ist4-5-6 ist4-6-1
ist4-6-2 ist4-6-3 ist4-6-4 ist4-6-5 ist4-6-6 ist4-7-1 ist4-7-2 ist4-7-3 ist4-7-4 ist4-7-5 ist4-7-6 ist4-8-1
ist4-8-2 ist4-8-3 ist4-8-4 ist4-8-5 ist4-8-6 ist4-9-1 ist4-9-2 ist4-9-3 ist4-9-4 ist4-9-5 ist4-9-6 ist5-1-1
ist5-1-2 ist5-1-3 ist5-1-4 ist5-1-5 ist5-1-6 ist5-2-1 ist5-2-2 ist5-2-3 ist5-2-4 ist5-2-5 ist5-2-6 ist5-3-1
ist5-3-2 ist5-3-3 ist5-3-4 ist5-3-5 ist5-3-6 ist5-4-1 ist5-4-2 ist5-4-3 ist5-4-4 ist5-4-5 ist5-4-6 psi1-1-1
psi1-1-2 psi1-1-3 psi1-1-4 psi1-1-5 psi1-1-6 psi1-10-1 psi1-10-2 psi1-10-3 psi1-10-4 psi1-10-5 psi1-10-6
psi1-2-1 psi1-2-2 psi1-2-3 psi1-2-4 psi1-2-5 psi1-2-6 psi1-3-1 psi1-3-2 psi1-3-3 psi1-3-4 psi1-3-5 psi1-3-6
psi1-4-1 psi1-4-2 psi1-4-3 psi1-4-4 psi1-4-5 psi1-4-6 psi1-5-1 psi1-5-2 psi1-5-3 psi1-5-4 psi1-5-5 psi1-5-6
psi1-6-1 psi1-6-2 psi1-6-3 psi1-6-4 psi1-6-5 psi1-6-6 psi1-7-1 psi1-7-2 psi1-7-3 psi1-7-4 psi1-7-5 psi1-7-6
psi1-8-1 psi1-8-2 psi1-8-3 psi1-8-4 psi1-8-5 psi1-8-6 psi1-9-1 psi1-9-2 psi1-9-3 psi1-9-4 psi1-9-5 psi1-9-6
psi2-1-1 psi2-1-2 psi2-1-3 psi2-1-4 psi2-1-5 psi2-1-6 psi2-10-1 psi2-10-2 psi2-10-3 psi2-10-4 psi2-10-5
psi2-10-6 psi2-2-1 psi2-2-2 psi2-2-3 psi2-2-4 psi2-2-5 psi2-2-6 psi2-3-1 psi2-3-2 psi2-3-3 psi2-3-4 psi2-3-5
psi2-3-6 psi2-4-1 psi2-4-2 psi2-4-3 psi2-4-4 psi2-4-5 psi2-4-6 psi2-5-1 psi2-5-2 psi2-5-3 psi2-5-4 psi2-5-5
psi2-5-6 psi2-6-1 psi2-6-2 psi2-6-3 psi2-6-4 psi2-6-5 psi2-6-6 psi2-7-1 psi2-7-2 psi2-7-3 psi2-7-4 psi2-7-5
psi2-7-6 psi2-8-1 psi2-8-2 psi2-8-3 psi2-8-4 psi2-8-5 psi2-8-6 psi2-9-1 psi2-9-2 psi2-9-3 psi2-9-4 psi2-9-5
psi2-9-6
', E' \n\r'), '\s+') as id
on conflict do nothing;

-- Ca în 20261024_01, plus întrebările.
create or replace function public.compute_user_points(
  p_user_id uuid,
  p_baseline_at timestamptz
)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with first_correct as (
    select
      coalesce(e.cycle, 0) as cycle_number,
      e.page_index,
      e.verse_ref,
      min(e.created_at) as first_correct_at
    from public.events e
    where e.user_id = p_user_id
      and e.correct is true
      and e.recorded_at > p_baseline_at
    group by coalesce(e.cycle, 0), e.page_index, e.verse_ref
  ),
  page_requirements as (
    select
      coalesce(e.cycle, 0) as cycle_number,
      e.page_index,
      max(e.page_size) as expected_answers
    from public.events e
    where e.user_id = p_user_id
      and e.recorded_at > p_baseline_at
      and e.page_index is not null
      and e.page_size is not null
    group by coalesce(e.cycle, 0), e.page_index
  ),
  completed_pages as (
    select
      r.cycle_number,
      r.page_index,
      r.expected_answers,
      count(f.verse_ref) as correct_answers,
      max(f.first_correct_at) as completed_at
    from page_requirements r
    left join first_correct f
      on f.cycle_number = r.cycle_number
      and f.page_index = r.page_index
    group by r.cycle_number, r.page_index, r.expected_answers
  ),
  clean_page_bonus as (
    select count(*) * 20 as bonus
    from completed_pages p
    where p.correct_answers >= p.expected_answers
      and not exists (
        select 1
        from public.events wrong
        where wrong.user_id = p_user_id
          and wrong.recorded_at > p_baseline_at
          and coalesce(wrong.cycle, 0) = p.cycle_number
          and wrong.page_index = p.page_index
          and wrong.correct is false
          and wrong.created_at < p.completed_at
      )
  ),
  daily_chapters as (
    select
      ((e.recorded_at at time zone 'Europe/Bucharest') - interval '3 hours')::date as reading_date,
      e.chapter_ref,
      max(e.chapter_size) as expected_verses,
      count(distinct e.verse_ref) filter (where e.correct is true) as correct_verses
    from public.events e
    where e.user_id = p_user_id
      and e.recorded_at > p_baseline_at
      and e.chapter_ref is not null
      and e.chapter_size is not null
    group by ((e.recorded_at at time zone 'Europe/Bucharest') - interval '3 hours')::date, e.chapter_ref
  ),
  qualifying_days as (
    select distinct reading_date
    from daily_chapters
    where correct_verses >= expected_verses
  ),
  sequenced_days as (
    select
      reading_date,
      reading_date - row_number() over (order by reading_date)::integer as streak_group
    from qualifying_days
  ),
  streaks as (
    select count(*)::integer as day_count
    from sequenced_days
    group by streak_group
  ),
  streak_bonus as (
    select coalesce(sum((day_count / 7) * 2000), 0) as bonus
    from streaks
  )
  select (
      (select count(*) * 10 from first_correct)
    + coalesce((select bonus from clean_page_bonus), 0)
    + coalesce((select bonus from streak_bonus), 0)
    + (select count(*) * 5
       from public.quiz_progress q
       join public.quiz_questions using (question_id)
       where q.user_id = p_user_id and q.first_correct_at > p_baseline_at)
  )::integer;
$$;

create or replace function public.recalculate_scores_after_quiz_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid;
begin
  for v_user_id in select distinct user_id from new_quiz loop
    perform public.recalculate_score_for_user(v_user_id);
  end loop;
  return null;
end;
$$;

revoke all on function public.compute_user_points(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.recalculate_scores_after_quiz_insert() from public, anon, authenticated;

drop trigger if exists quiz_progress_recalculate_scores on public.quiz_progress;
create trigger quiz_progress_recalculate_scores
after insert on public.quiz_progress
referencing new table as new_quiz
for each statement execute function public.recalculate_scores_after_quiz_insert();

-- Doar conturile cu întrebări nimerite; diferența intră și în începutul zilei („+XXX azi”).
do $$
declare
  v_user_id uuid;
  v_before integer;
begin
  for v_user_id in select distinct user_id from public.quiz_progress order by 1 loop
    perform pg_advisory_xact_lock(hashtext(v_user_id::text));
    v_before := coalesce((select points from public.scores where user_id = v_user_id), 0);
    perform public.recalculate_score_for_user(v_user_id);
    update public.scores set day_start_points = day_start_points + (points - v_before)
      where user_id = v_user_id and points <> v_before;
  end loop;
end;
$$;

commit;
