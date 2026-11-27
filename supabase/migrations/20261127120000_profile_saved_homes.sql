-- =====================================================================
-- Profile details for people moving + saved homes ("favorites").
-- Run after 20261126120000_init.sql and 20261126130000_grants.sql.
-- =====================================================================

-- ---------- Profile: only what helps an agent prepare a rental ----------
-- Deliberately no nationality, age or family status (we never ask for them).
alter table public.profiles
  add column if not exists situation text check (situation in ('employed', 'freelance', 'student')),
  add column if not exists move_in date,
  add column if not exists stay_months smallint check (stay_months between 1 and 36),
  add column if not exists budget_max integer check (budget_max between 0 and 100000),
  add column if not exists timezone text check (char_length(timezone) <= 64),
  add column if not exists about text check (char_length(about) <= 600);

-- ---------- Saved homes ----------
-- Keyed by the home's public slug, so it works with the current catalog
-- and keeps working once listings come from public.properties.
create table if not exists public.saved_homes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  home_slug text not null check (char_length(home_slug) between 1 and 160),
  created_at timestamptz not null default now(),
  primary key (user_id, home_slug)
);
create index if not exists saved_homes_user_created on public.saved_homes (user_id, created_at desc);

alter table public.saved_homes enable row level security;

create policy "saved homes: own rows" on public.saved_homes
  for select using (user_id = auth.uid());
create policy "saved homes: add own" on public.saved_homes
  for insert with check (user_id = auth.uid());
create policy "saved homes: remove own" on public.saved_homes
  for delete using (user_id = auth.uid());

grant select, insert, delete on public.saved_homes to authenticated;
grant all on public.saved_homes to service_role;
