-- =====================================================================
-- Shared rate limits (work across every serverless instance) and demo accounts.
-- Run after 20261202120000_tenant_docs_alerts_activity.sql.
-- =====================================================================

-- ---------- Rate limits: fixed windows, keys are hashed by the app (no raw IPs stored) ----------
create table if not exists public.rate_limits (
  key text not null check (char_length(key) <= 120),
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security; -- no policies: only the server key touches it

create or replace function public.hit_rate_limit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  c integer;
begin
  insert into public.rate_limits (key, window_start, count) values (p_key, w, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into c;
  -- Occasional cleanup of old windows
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return c <= p_max;
end $$;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant all on public.rate_limits to service_role;

-- ---------- Demo accounts: can look around and act, but nothing destructive and no real emails ----------
alter table public.profiles add column if not exists is_demo boolean not null default false;

-- Only the server key (seed script) can set is_demo; nobody can flip it from the app.
create or replace function public.guard_profile_demo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_demo is distinct from old.is_demo and auth.uid() is not null then
    raise exception 'is_demo can only be changed by the server';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_demo on public.profiles;
create trigger profiles_guard_demo before update on public.profiles
  for each row execute function public.guard_profile_demo();
