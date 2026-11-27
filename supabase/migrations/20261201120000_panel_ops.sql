-- =====================================================================
-- Staff panel operations: video visits, outgoing emails, tenant documents, owner accounts.
-- Run after 20261130120000_panel_tenants.sql.
-- =====================================================================

-- ---------- Video visits ----------
create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.assistant_leads (id) on delete set null,
  property_id uuid references public.properties (id) on delete set null,
  agent_id uuid not null references public.profiles (id),
  tenant_name text not null check (char_length(tenant_name) between 1 and 120),
  tenant_email text not null check (char_length(tenant_email) <= 200),
  tenant_time_zone text check (char_length(tenant_time_zone) <= 64),
  lang text not null default 'en' check (lang in ('en', 'pt', 'es')),
  starts_at timestamptz not null,
  duration_min smallint not null default 30 check (duration_min between 10 and 120),
  meeting_url text not null check (char_length(meeting_url) <= 300),
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'cancelled', 'no_show')),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists visits_agenda_idx on public.visits (starts_at);
create index if not exists visits_agent_idx on public.visits (agent_id, starts_at);
drop trigger if exists visits_touch on public.visits;
create trigger visits_touch before update on public.visits for each row execute function public.touch_updated_at();

alter table public.visits enable row level security;
drop policy if exists "visits staff all" on public.visits;
create policy "visits staff all" on public.visits for all using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.visits to authenticated;
grant all on public.visits to service_role;

-- ---------- Outgoing emails (sent through Resend, or "simulated" when no key is set) ----------
create table if not exists public.email_log (
  id uuid primary key default gen_random_uuid(),
  to_email text not null check (char_length(to_email) <= 200),
  subject text not null check (char_length(subject) <= 300),
  html text not null,
  template text not null,
  related_id uuid,
  status text not null check (status in ('sent', 'simulated', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create index if not exists email_log_created_idx on public.email_log (created_at desc);
alter table public.email_log enable row level security;
drop policy if exists "email log staff read" on public.email_log;
create policy "email log staff read" on public.email_log for select using (public.is_staff());
grant select on public.email_log to authenticated;
grant all on public.email_log to service_role;

-- ---------- Documents a tenant has already handed in (per request) ----------
alter table public.assistant_leads
  add column if not exists documents_received text[] not null default '{}';

-- ---------- Owner accounts, for linking a home to its owner ----------
create or replace function public.staff_list_owners()
returns table (id uuid, email text, full_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, u.email::text, p.full_name
  from public.profiles p
  join auth.users u on u.id = p.id
  where public.is_staff() and p.role = 'owner'
  order by p.full_name nulls last
$$;
revoke all on function public.staff_list_owners() from public, anon;
grant execute on function public.staff_list_owners() to authenticated;

-- Staff need every agent's email to notify them (service key reads auth.users server-side; nothing else).
