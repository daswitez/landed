-- =====================================================================
-- Leads from listings (visit / apply / ask / contact) + what the staff panel needs.
-- Run after 20261128120000_listing_photos.sql.
-- =====================================================================

-- ---------- One queue for every request a person sends ----------
-- assistant_leads already holds the AI assistant handoffs; listing forms land here too.
alter table public.assistant_leads
  add column if not exists intent text not null default 'assistant'
    check (intent in ('assistant', 'visit', 'apply', 'ask', 'contact')),
  add column if not exists property_id uuid references public.properties (id) on delete set null,
  add column if not exists phone text check (char_length(phone) <= 40),
  add column if not exists preferred_times text check (char_length(preferred_times) <= 300),
  add column if not exists agent_notes text check (char_length(agent_notes) <= 5000);

create index if not exists assistant_leads_property_idx on public.assistant_leads (property_id);
create index if not exists assistant_leads_agent_idx on public.assistant_leads (assigned_agent_id);

-- Inserts come from the API with the server key after validation (anonymous visitors included),
-- so there is no public insert policy. Staff read and update (existing policies).

-- ---------- Admin: list accounts with their email ----------
-- auth.users is not exposed to the Data API; this function returns only what the team page needs.
create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, role public.user_role, city_id text, languages text[], created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, u.email::text, p.full_name, p.role, p.city_id, p.languages, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where public.is_admin()
  order by p.role, p.created_at desc
$$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- ---------- Admins can set an agent's public languages ----------
-- (profiles admin update policy already exists; nothing else needed)
