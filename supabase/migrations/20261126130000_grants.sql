-- =====================================================================
-- Explicit table privileges.
-- Newer Supabase projects don't expose new tables to the Data API automatically,
-- so every role gets exactly what it needs. RLS still decides which ROWS each user sees.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Server-side jobs (secret key): full access, used only after validation in /api.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Signed-in users: table access, filtered row by row by RLS policies.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.auth_role(), public.is_admin(), public.is_staff() to authenticated;

-- Visitors without a session: reference data and the safe public view only.
grant select on public.cities, public.neighborhoods, public.categories, public.property_categories to anon;
grant select on public.public_properties to anon, authenticated;
grant execute on function public.auth_role(), public.is_admin(), public.is_staff() to anon;

-- Same rules for tables created later.
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
