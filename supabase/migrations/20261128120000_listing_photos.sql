-- =====================================================================
-- Listing photos in Supabase Storage + what the public pages need.
-- Run after 20261127120000_profile_saved_homes.sql.
-- =====================================================================

-- ---------- Photo credits (stock / CC photos until agents upload their own) ----------
alter table public.property_images
  add column if not exists credit jsonb not null default '{}'::jsonb; -- { author, author_url, license, license_url, source_url }

-- ---------- Agents: languages shown on listings ----------
alter table public.profiles
  add column if not exists languages text[] not null default '{}';

-- ---------- Storage: one public bucket for listing and neighborhood photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-photos', 'property-photos', true, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'image/avif'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can view (public bucket). Only staff (agents/admins) upload, replace or delete.
drop policy if exists "property photos staff insert" on storage.objects;
drop policy if exists "property photos staff update" on storage.objects;
drop policy if exists "property photos staff delete" on storage.objects;
create policy "property photos staff insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'property-photos' and public.is_staff());
create policy "property photos staff update" on storage.objects for update to authenticated
  using (bucket_id = 'property-photos' and public.is_staff())
  with check (bucket_id = 'property-photos' and public.is_staff());
create policy "property photos staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'property-photos' and public.is_staff());

-- ---------- Public view: add photos and the agent's public card ----------
-- New columns go at the end so "create or replace" keeps grants and dependants.
create or replace view public.public_properties
with (security_invoker = false) as
select
  p.id, p.slug, p.status, p.city_id, p.neighborhood_id, p.title, p.description,
  round(p.lng::numeric, 3)::double precision as lng,
  round(p.lat::numeric, 3)::double precision as lat,
  p.bedrooms, p.area_m2, p.rent, p.bills, p.internet, p.total_monthly,
  p.deposit_months, p.min_months, p.max_months, p.available_from,
  p.furnished, p.pets_allowed, p.featured, p.featured_order, p.visited_on, p.video_url,
  p.agent_id,
  coalesce(array_agg(pc.category_id) filter (where pc.category_id is not null), '{}') as category_ids,
  coalesce((
    select json_agg(json_build_object('path', i.storage_path, 'alt', i.alt, 'credit', i.credit) order by i.sort_order)
    from public.property_images i where i.property_id = p.id
  ), '[]'::json) as images,
  (select json_build_object('name', coalesce(a.full_name, 'Landed'), 'languages', a.languages)
   from public.profiles a where a.id = p.agent_id) as agent
from public.properties p
left join public.property_categories pc on pc.property_id = p.id
where p.status in ('published', 'reserved')
group by p.id;
