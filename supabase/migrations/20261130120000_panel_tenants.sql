-- =====================================================================
-- Staff panel: people who want to rent (tenant accounts with their details and saved homes).
-- Run after 20261129120000_leads_and_panel.sql.
-- =====================================================================

-- auth.users (email) and saved_homes (own rows only) are not readable by staff directly;
-- this function returns just what an agent needs to help someone find a home.
create or replace function public.staff_list_tenants()
returns table (
  id uuid,
  email text,
  full_name text,
  phone text,
  preferred_lang text,
  situation text,
  move_in date,
  stay_months smallint,
  budget_max integer,
  timezone text,
  about text,
  created_at timestamptz,
  saved_slugs text[]
)
language sql stable security definer set search_path = '' as $$
  select
    p.id, u.email::text, p.full_name, p.phone, p.preferred_lang, p.situation, p.move_in,
    p.stay_months, p.budget_max, p.timezone, p.about, p.created_at,
    coalesce((select array_agg(s.home_slug order by s.created_at desc) from public.saved_homes s where s.user_id = p.id), '{}')
  from public.profiles p
  join auth.users u on u.id = p.id
  where public.is_staff() and p.role = 'tenant'
  order by p.created_at desc
$$;
revoke all on function public.staff_list_tenants() from public, anon;
grant execute on function public.staff_list_tenants() to authenticated;
