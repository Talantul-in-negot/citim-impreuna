-- Numele cu diacritice („Ștefan”) au adresa internă fără ele (stefan@citim.app), pentru că
-- Supabase Auth nu acceptă diacritice în adresă. Funcția compara numele cu adresa literă cu literă,
-- deci ar fi afișat „stefan”. Acum literele de mai jos sunt socotite egale cu cele fără semn;
-- orice altă diferență rămâne refuzată, ca nimeni să nu poată lua numele altui participant.
-- Conturile existente nu se schimbă. Sigur la rulări repetate.
begin;
set local lock_timeout = '5s';

create or replace function public.account_display_name(p_user_id uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    (select case when u.email ~* '@(citim\.app|test\.com)$' then
        coalesce(
          case when nullif(trim(u.raw_user_meta_data ->> 'username'), '') is not null
                and lower(regexp_replace(translate(normalize(trim(u.raw_user_meta_data ->> 'username'), NFC),
                      'ăâîșțşţáéíóöőúüűĂÂÎȘȚŞŢÁÉÍÓÖŐÚÜŰ',
                      'aaiststaeiooouuuAAISTSTAEIOOOUUU'), '\s+', '_', 'g'))
                    = lower(split_part(u.email, '@', 1))
            then trim(u.raw_user_meta_data ->> 'username') end,
          nullif(split_part(u.email, '@', 1), ''))
      end
     from auth.users u where u.id = p_user_id),
    'Utilizator'
  );
$$;

revoke all on function public.account_display_name(uuid) from public, anon, authenticated;

-- Doar numele, dacă cineva și-a făcut deja cont cu diacritice; fără recalcularea punctelor.
update public.scores s set user_name = public.account_display_name(s.user_id)
where s.user_name is distinct from public.account_display_name(s.user_id);

commit;
