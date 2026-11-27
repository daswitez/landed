-- =====================================================================
-- Tenant documents (private bucket), search alerts, activity log, metrics helpers,
-- and letting people see their own requests and visits.
-- Run after 20261201120000_panel_ops.sql.
-- =====================================================================

-- ---------- People see their own requests and visits (matched by account or email) ----------
drop policy if exists "assistant_leads own by email" on public.assistant_leads;
create policy "assistant_leads own by email" on public.assistant_leads for select
  using (lower(email) = lower(auth.email()));

drop policy if exists "visits own" on public.visits;
create policy "visits own" on public.visits for select
  using (lower(tenant_email) = lower(auth.email()));

-- ---------- Tenant documents: private bucket, one folder per user ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tenant-docs', 'tenant-docs', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tenant docs own read" on storage.objects;
drop policy if exists "tenant docs own write" on storage.objects;
drop policy if exists "tenant docs own delete" on storage.objects;
drop policy if exists "tenant docs staff read" on storage.objects;
create policy "tenant docs own read" on storage.objects for select to authenticated
  using (bucket_id = 'tenant-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "tenant docs own write" on storage.objects for insert to authenticated
  with check (bucket_id = 'tenant-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "tenant docs own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'tenant-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "tenant docs staff read" on storage.objects for select to authenticated
  using (bucket_id = 'tenant-docs' and public.is_staff());

create table if not exists public.tenant_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  doc_type text not null check (doc_type ~ '^[a-z0-9_]{2,40}$'),
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) <= 200),
  size_bytes integer not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);
create index if not exists tenant_documents_user_idx on public.tenant_documents (user_id, created_at desc);
alter table public.tenant_documents enable row level security;
drop policy if exists "tenant documents own" on public.tenant_documents;
drop policy if exists "tenant documents staff read" on public.tenant_documents;
create policy "tenant documents own" on public.tenant_documents for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "tenant documents staff read" on public.tenant_documents for select using (public.is_staff());
grant select, insert, delete on public.tenant_documents to authenticated;
grant all on public.tenant_documents to service_role;

-- ---------- Search alerts ("tell me when a home like this is published") ----------
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lang text not null default 'en' check (lang in ('en', 'pt', 'es')),
  filters jsonb not null,           -- { city, max, beds[], pets, hoods[], to, mins }
  label text not null check (char_length(label) <= 200),
  last_notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists saved_searches_user_idx on public.saved_searches (user_id);
alter table public.saved_searches enable row level security;
drop policy if exists "saved searches own" on public.saved_searches;
create policy "saved searches own" on public.saved_searches for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.saved_searches to authenticated;
grant all on public.saved_searches to service_role;

-- ---------- Activity log: who changed what ----------
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  entity text not null check (entity in ('lead', 'owner_request', 'property', 'visit', 'rental', 'user')),
  entity_id uuid not null,
  action text not null check (char_length(action) <= 60),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_entity_idx on public.activity_log (entity, entity_id, created_at desc);
create index if not exists activity_created_idx on public.activity_log (created_at desc);
alter table public.activity_log enable row level security;
drop policy if exists "activity staff read" on public.activity_log;
drop policy if exists "activity staff insert" on public.activity_log;
create policy "activity staff read" on public.activity_log for select using (public.is_staff());
create policy "activity staff insert" on public.activity_log for insert with check (public.is_staff() and actor_id = auth.uid());
grant select, insert on public.activity_log to authenticated;
grant all on public.activity_log to service_role;

-- ---------- Metrics: how many times each home was saved (saved_homes is private per user) ----------
create or replace function public.staff_saved_counts()
returns table (home_slug text, saves bigint)
language sql stable security definer set search_path = '' as $$
  select s.home_slug, count(*) from public.saved_homes s where public.is_staff() group by s.home_slug
$$;
revoke all on function public.staff_saved_counts() from public, anon;
grant execute on function public.staff_saved_counts() to authenticated;
