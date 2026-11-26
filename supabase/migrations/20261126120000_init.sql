-- =====================================================================
-- Landed · initial schema
-- Roles: admin · agent · tenant (people moving) · owner (people renting out)
-- Every query from the app goes through Next.js API routes on the server.
-- RLS is still enabled everywhere as a second line of defence.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.user_role as enum ('admin', 'agent', 'tenant', 'owner');
create type public.property_status as enum ('draft', 'pending_review', 'published', 'reserved', 'rented', 'archived');
create type public.owner_request_status as enum ('new', 'contacted', 'visit_scheduled', 'converted', 'declined');
create type public.rental_status as enum ('active', 'ended', 'cancelled');

-- ---------- Generic updated_at trigger ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- Reference data (per-city rules live here, not in code) ----------
create table public.cities (
  id text primary key,                         -- 'lisboa', 'porto'
  name text not null,
  country_code char(2) not null,
  timezone text not null,                      -- 'Europe/Lisbon'
  center_lng double precision not null,
  center_lat double precision not null,
  max_deposit_months smallint not null default 2 check (max_deposit_months between 0 and 6),
  required_documents jsonb not null default '{}'::jsonb, -- per profile: employed / freelance / student
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.neighborhoods (
  id text primary key,
  city_id text not null references public.cities (id),
  name text not null,
  center_lng double precision not null,
  center_lat double precision not null,
  vibe jsonb not null default '{}'::jsonb,     -- { en, pt, es }
  typical_t1 integer check (typical_t1 > 0),
  image_url text,
  created_at timestamptz not null default now()
);

create table public.categories (
  id text primary key,
  slug text not null unique,
  name jsonb not null,                         -- { en, pt, es }
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Profiles (1:1 with auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'tenant',
  full_name text,
  phone text,
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'pt', 'es')),
  city_id text references public.cities (id), -- agents: the city they work in
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Role helpers. SECURITY DEFINER so policies can read profiles without recursion.
create or replace function public.auth_role()
returns public.user_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('admin', 'agent') from public.profiles where id = auth.uid()), false)
$$;

-- New sign-ups can only become tenant or owner. Agents and admins are promoted by an admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted text := new.raw_user_meta_data ->> 'role';
  lang text := coalesce(new.raw_user_meta_data ->> 'lang', 'en');
begin
  insert into public.profiles (id, role, full_name, preferred_lang)
  values (
    new.id,
    case when wanted = 'owner' then 'owner'::public.user_role else 'tenant'::public.user_role end,
    new.raw_user_meta_data ->> 'full_name',
    case when lang in ('en', 'pt', 'es') then lang else 'en' end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nobody can change their own role; only an admin can change anyone's.
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and auth.uid() is not null then
    raise exception 'Only admins can change roles';
  end if;
  return new;
end $$;
create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------- Agency settings (single row) ----------
create table public.settings (
  id boolean primary key default true check (id),
  commission_percent numeric(5, 2) not null default 10.00 check (commission_percent between 0 and 100),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);
insert into public.settings (id) values (true);
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------- Owner requests: an owner asks an agent to list their home ----------
create table public.owner_requests (
  id uuid primary key default gen_random_uuid(),
  status public.owner_request_status not null default 'new',
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 40),
  lang text not null default 'en' check (lang in ('en', 'pt', 'es')),
  city_id text not null references public.cities (id),
  address text not null check (char_length(address) between 3 and 300),
  property_type text not null check (property_type in ('studio', 't1', 't2', 't3')),
  furnished text check (furnished in ('yes', 'partly', 'no')),
  available_from date,
  expected_rent integer check (expected_rent > 0),
  message text check (char_length(message) <= 2000),
  consent_at timestamptz not null,
  owner_id uuid references public.profiles (id),          -- linked once the owner has an account
  assigned_agent_id uuid references public.profiles (id),
  agent_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index owner_requests_status_idx on public.owner_requests (status, created_at desc);
create index owner_requests_agent_idx on public.owner_requests (assigned_agent_id);
create trigger owner_requests_touch before update on public.owner_requests
  for each row execute function public.touch_updated_at();

-- ---------- Properties: registered by an agent, approved by an admin ----------
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status public.property_status not null default 'draft',
  city_id text not null references public.cities (id),
  neighborhood_id text references public.neighborhoods (id),
  agent_id uuid not null references public.profiles (id),
  owner_id uuid references public.profiles (id),
  owner_request_id uuid references public.owner_requests (id),
  title jsonb not null,                        -- { en, pt, es }
  description jsonb not null default '{}'::jsonb,
  address text not null,                       -- private: never exposed by public_properties
  lng double precision not null,
  lat double precision not null,
  bedrooms smallint not null check (bedrooms between 0 and 10),
  area_m2 integer check (area_m2 > 0),
  rent integer not null check (rent > 0),      -- € / month
  bills integer not null default 0 check (bills >= 0),
  internet integer not null default 0 check (internet >= 0),
  total_monthly integer generated always as (rent + bills + internet) stored,
  deposit_months smallint not null default 2 check (deposit_months between 0 and 6),
  min_months smallint not null default 3 check (min_months between 1 and 24),
  max_months smallint not null default 12 check (max_months between 1 and 36),
  available_from date,
  furnished boolean not null default true,
  pets_allowed boolean not null default false,
  featured boolean not null default false,     -- set by an admin for the landing page
  featured_order smallint,
  visited_on date,                             -- date of the Landed visit (shown on the listing)
  video_url text,
  submitted_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (min_months <= max_months)
);
create index properties_public_idx on public.properties (city_id, status, total_monthly);
create index properties_featured_idx on public.properties (featured_order) where featured;
create index properties_agent_idx on public.properties (agent_id);
create index properties_owner_idx on public.properties (owner_id);
create trigger properties_touch before update on public.properties
  for each row execute function public.touch_updated_at();

-- Workflow guard: agents submit, only admins publish / feature.
create or replace function public.guard_property_workflow()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    return new; -- service role / SQL editor
  end if;

  if not public.is_admin() then
    if new.featured is distinct from coalesce(old.featured, false)
       or new.featured_order is distinct from old.featured_order then
      raise exception 'Only admins can feature properties';
    end if;
    -- Going live for the first time (or again after archive) needs an admin.
    -- Coming back from reserved/rented (a rental ended) is allowed.
    if new.status = 'published'
       and (tg_op = 'INSERT' or old.status in ('draft', 'pending_review', 'archived')) then
      raise exception 'Only admins can publish properties';
    end if;
  end if;

  if new.status = 'pending_review' and (tg_op = 'INSERT' or old.status is distinct from 'pending_review') then
    new.submitted_at := now();
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status in ('draft', 'pending_review', 'archived')) then
    new.approved_at := now();
    new.approved_by := auth.uid();
  end if;
  return new;
end $$;
create trigger properties_guard before insert or update on public.properties
  for each row execute function public.guard_property_workflow();

create table public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  storage_path text not null,
  alt jsonb not null default '{}'::jsonb,
  taken_on date,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index property_images_property_idx on public.property_images (property_id, sort_order);

create table public.property_categories (
  property_id uuid not null references public.properties (id) on delete cascade,
  category_id text not null references public.categories (id) on delete cascade,
  primary key (property_id, category_id)
);

-- ---------- Rentals: no payments, just who rents what, for how much ----------
create table public.rentals (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id),
  tenant_id uuid references public.profiles (id),
  tenant_name text,
  tenant_email text,
  start_date date not null,
  end_date date,
  monthly_rent integer not null check (monthly_rent > 0),
  -- Snapshot of the agency commission when the rental is created (set by trigger).
  commission_percent numeric(5, 2) not null check (commission_percent between 0 and 100),
  commission_amount numeric(10, 2) generated always as (round(monthly_rent * commission_percent / 100, 2)) stored,
  status public.rental_status not null default 'active',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date > start_date),
  check (tenant_id is not null or tenant_name is not null)
);
create unique index rentals_one_active_per_property on public.rentals (property_id) where status = 'active';
create trigger rentals_touch before update on public.rentals
  for each row execute function public.touch_updated_at();

-- Commission is always taken from settings: callers cannot choose it.
create or replace function public.apply_rental_commission()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select commission_percent into new.commission_percent from public.settings where id;
  new.created_by := coalesce(new.created_by, auth.uid());
  return new;
end $$;
create trigger rentals_commission before insert on public.rentals
  for each row execute function public.apply_rental_commission();

-- Keep the property status in step with its rentals.
create or replace function public.sync_property_status_from_rental()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' then
    update public.properties set status = 'rented' where id = new.property_id;
  elsif tg_op = 'UPDATE' and old.status = 'active' and new.status <> 'active' then
    update public.properties set status = 'published' where id = new.property_id and status = 'rented';
  end if;
  return new;
end $$;
create trigger rentals_sync_property after insert or update of status on public.rentals
  for each row execute function public.sync_property_status_from_rental();

-- ---------- Public view: only what a visitor may see ----------
create view public.public_properties
with (security_invoker = false) as
select
  p.id, p.slug, p.status, p.city_id, p.neighborhood_id, p.title, p.description,
  -- rounded location: the exact address is only shared after approval of an application
  round(p.lng::numeric, 3)::double precision as lng,
  round(p.lat::numeric, 3)::double precision as lat,
  p.bedrooms, p.area_m2, p.rent, p.bills, p.internet, p.total_monthly,
  p.deposit_months, p.min_months, p.max_months, p.available_from,
  p.furnished, p.pets_allowed, p.featured, p.featured_order, p.visited_on, p.video_url,
  p.agent_id,
  coalesce(array_agg(pc.category_id) filter (where pc.category_id is not null), '{}') as category_ids
from public.properties p
left join public.property_categories pc on pc.property_id = p.id
where p.status in ('published', 'reserved')
group by p.id;

-- ---------- Row Level Security ----------
alter table public.cities enable row level security;
alter table public.neighborhoods enable row level security;
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.owner_requests enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;
alter table public.property_categories enable row level security;
alter table public.rentals enable row level security;

-- Reference data: readable by everyone, written by admins.
create policy "cities readable" on public.cities for select using (true);
create policy "cities admin write" on public.cities for all using (public.is_admin()) with check (public.is_admin());
create policy "neighborhoods readable" on public.neighborhoods for select using (true);
create policy "neighborhoods admin write" on public.neighborhoods for all using (public.is_admin()) with check (public.is_admin());
create policy "categories readable" on public.categories for select using (true);
create policy "categories admin write" on public.categories for all using (public.is_admin()) with check (public.is_admin());

-- Profiles: you see yourself; staff see everyone; admins edit anyone.
create policy "profiles self read" on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy "profiles self update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles admin update" on public.profiles for update using (public.is_admin()) with check (public.is_admin());

-- Settings: staff read (agents need the %), admins write.
create policy "settings staff read" on public.settings for select using (public.is_staff());
create policy "settings admin update" on public.settings for update using (public.is_admin()) with check (public.is_admin());

-- Owner requests: inserted by the API (service role) after validation.
-- Staff manage them; an owner with an account sees their own.
create policy "owner_requests staff read" on public.owner_requests for select using (public.is_staff() or owner_id = auth.uid());
create policy "owner_requests staff update" on public.owner_requests for update using (public.is_staff()) with check (public.is_staff());
create policy "owner_requests admin delete" on public.owner_requests for delete using (public.is_admin());

-- Properties: public reads go through public_properties.
create policy "properties staff or owner read" on public.properties for select
  using (public.is_staff() or owner_id = auth.uid());
create policy "properties agent insert" on public.properties for insert
  with check (public.is_admin() or (public.auth_role() = 'agent' and agent_id = auth.uid()));
create policy "properties agent update" on public.properties for update
  using (public.is_admin() or (public.auth_role() = 'agent' and agent_id = auth.uid()))
  with check (public.is_admin() or (public.auth_role() = 'agent' and agent_id = auth.uid()));
create policy "properties admin delete" on public.properties for delete using (public.is_admin());

create policy "images readable when public" on public.property_images for select using (
  exists (select 1 from public.properties p where p.id = property_id
          and (p.status in ('published', 'reserved') or public.is_staff() or p.owner_id = auth.uid()))
);
create policy "images staff write" on public.property_images for all using (public.is_staff()) with check (public.is_staff());

create policy "property_categories readable" on public.property_categories for select using (true);
create policy "property_categories staff write" on public.property_categories for all using (public.is_staff()) with check (public.is_staff());

-- Rentals: staff manage; owners and tenants see their own.
create policy "rentals read" on public.rentals for select using (
  public.is_staff() or tenant_id = auth.uid()
  or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid())
);
create policy "rentals staff insert" on public.rentals for insert with check (public.is_staff());
create policy "rentals staff update" on public.rentals for update using (public.is_staff()) with check (public.is_staff());

-- The public view is the only thing anonymous visitors can query.
revoke all on public.public_properties from anon, authenticated;
grant select on public.public_properties to anon, authenticated;

-- ---------- AI assistant → real agent handoff ----------
-- The assistant only collects information; an agent books visits and decides.
create table public.assistant_leads (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'new' check (status in ('new', 'contacted', 'visit_scheduled', 'closed')),
  lang text not null default 'en' check (lang in ('en', 'pt', 'es')),
  city_id text references public.cities (id),
  full_name text check (char_length(full_name) <= 120),
  email text not null check (char_length(email) <= 200),
  move_in date,
  months smallint check (months between 1 and 36),
  budget_total integer check (budget_total > 0),
  situation text check (situation in ('employed', 'freelance', 'student')),
  home_time_zone text,
  notes text check (char_length(notes) <= 2000),
  missing_documents text[] not null default '{}',
  transcript jsonb not null default '[]'::jsonb,
  user_id uuid references public.profiles (id),
  assigned_agent_id uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index assistant_leads_status_idx on public.assistant_leads (status, created_at desc);
create trigger assistant_leads_touch before update on public.assistant_leads
  for each row execute function public.touch_updated_at();

alter table public.assistant_leads enable row level security;
create policy "assistant_leads staff read" on public.assistant_leads for select using (public.is_staff() or user_id = auth.uid());
create policy "assistant_leads staff update" on public.assistant_leads for update using (public.is_staff()) with check (public.is_staff());
