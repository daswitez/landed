-- =====================================================================
-- Agent tools: availability, self-booking without clashes, reminders,
-- lead follow-up; tenants see their lease; documents for tenants without an account;
-- a snapshot of the demo homes so the nightly reset can restore them.
-- Run after 20261204120000_agent_scoped_listing_writes.sql.
-- =====================================================================

-- ---------- Weekly availability per agent (Lisbon local time) ----------
create table if not exists public.agent_availability (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.profiles (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists agent_availability_agent_idx on public.agent_availability (agent_id, weekday);
alter table public.agent_availability enable row level security;
drop policy if exists "availability staff read" on public.agent_availability;
create policy "availability staff read" on public.agent_availability for select using (public.is_staff());
drop policy if exists "availability own write" on public.agent_availability;
create policy "availability own write" on public.agent_availability for all
  using (agent_id = auth.uid() or public.is_admin())
  with check (agent_id = auth.uid() or public.is_admin());

-- ---------- Visits: no double booking, reminder flags ----------
create extension if not exists btree_gist with schema extensions;
alter table public.visits
  add column if not exists reminder_24h_at timestamptz,
  add column if not exists reminder_1h_at timestamptz,
  add column if not exists booked_by text not null default 'agent' check (booked_by in ('agent', 'tenant', 'assistant'));
-- Already-overlapping scheduled visits would block the constraint: cancel the later ones first
update public.visits v set status = 'cancelled', notes = coalesce(v.notes || E'\n', '') || '[auto] overlapped another visit'
where v.status = 'scheduled' and exists (
  select 1 from public.visits o
  where o.agent_id = v.agent_id and o.status = 'scheduled' and o.id <> v.id
    and o.starts_at <= v.starts_at and o.created_at < v.created_at
    and tstzrange(o.starts_at, o.starts_at + make_interval(mins => o.duration_min)) && tstzrange(v.starts_at, v.starts_at + make_interval(mins => v.duration_min))
);
create or replace function public.visit_range(s timestamptz, m smallint)
returns tstzrange language sql immutable as $$ select tstzrange(s, s + make_interval(mins => m::int)) $$;
alter table public.visits drop constraint if exists visits_no_overlap;
alter table public.visits add constraint visits_no_overlap
  exclude using gist (agent_id with =, public.visit_range(starts_at, duration_min) with &&)
  where (status = 'scheduled');

-- ---------- Lead follow-up ----------
alter table public.assistant_leads
  add column if not exists next_action_at timestamptz,
  add column if not exists next_action_note text check (char_length(next_action_note) <= 300),
  add column if not exists last_reply_at timestamptz;

-- ---------- Tenants see their own lease (also when it was created with just their email) ----------
drop policy if exists "rentals read" on public.rentals;
create policy "rentals read" on public.rentals for select using (
  public.is_staff() or tenant_id = auth.uid()
  or (tenant_email is not null and lower(tenant_email) = lower(auth.email()))
  or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid())
);

-- ---------- Documents attached to a rental (tenants without an account, or extra papers) ----------
create table if not exists public.rental_documents (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals (id) on delete cascade,
  doc_type text not null check (char_length(doc_type) <= 40),
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) <= 200),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index if not exists rental_documents_rental_idx on public.rental_documents (rental_id);
alter table public.rental_documents enable row level security;
drop policy if exists "rental docs staff" on public.rental_documents;
create policy "rental docs staff" on public.rental_documents for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "rental docs tenant read" on public.rental_documents;
create policy "rental docs tenant read" on public.rental_documents for select using (
  exists (select 1 from public.rentals r where r.id = rental_id
          and (r.tenant_id = auth.uid() or lower(r.tenant_email) = lower(auth.email())))
);
-- Files live in the private tenant-docs bucket under rentals/<rental_id>/…; staff may read and write there
drop policy if exists "tenant-docs staff rentals" on storage.objects;
create policy "tenant-docs staff rentals" on storage.objects for all
  using (bucket_id = 'tenant-docs' and (storage.foldername(name))[1] = 'rentals' and public.is_staff())
  with check (bucket_id = 'tenant-docs' and (storage.foldername(name))[1] = 'rentals' and public.is_staff());

-- ---------- Demo snapshot: the nightly reset restores demo homes to this state ----------
create table if not exists public.demo_snapshots (
  key text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.demo_snapshots enable row level security; -- server key only

-- ---------- "My lease": what a tenant needs to see about the home they rent ----------
-- (rented homes are no longer public and tenants can't read the properties table)
create or replace function public.my_leases()
returns table (
  id uuid, status public.rental_status, start_date date, end_date date, monthly_rent integer,
  title jsonb, address text, city_id text, neighborhood_id text, deposit_months smallint,
  cover text, agent_name text, slug text
)
language sql stable security definer set search_path = '' as $$
  select r.id, r.status, r.start_date, r.end_date, r.monthly_rent,
         p.title, p.address, p.city_id, p.neighborhood_id, p.deposit_months::smallint,
         (select i.storage_path from public.property_images i where i.property_id = p.id order by i.sort_order limit 1),
         a.full_name, p.slug
  from public.rentals r
  join public.properties p on p.id = r.property_id
  left join public.profiles a on a.id = p.agent_id
  where auth.uid() is not null
    and (r.tenant_id = auth.uid() or (r.tenant_email is not null and lower(r.tenant_email) = lower(auth.email())))
  order by (r.status = 'active') desc, r.start_date desc;
$$;
revoke all on function public.my_leases() from public, anon;
grant execute on function public.my_leases() to authenticated;
