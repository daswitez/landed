-- =====================================================================
-- Agents can only change categories and photos of their own homes (admins: any).
-- Before, any staff member could edit another agent's categories/photos.
-- Run after 20261203120000_rate_limits_demo.sql.
-- =====================================================================

create or replace function public.can_edit_property(p_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or exists (select 1 from public.properties p where p.id = p_id and p.agent_id = auth.uid() and public.auth_role() = 'agent');
$$;
grant execute on function public.can_edit_property(uuid) to authenticated;

drop policy if exists "property_categories staff write" on public.property_categories;
create policy "property_categories editor write" on public.property_categories for all
  using (public.can_edit_property(property_id))
  with check (public.can_edit_property(property_id));

drop policy if exists "images staff write" on public.property_images;
create policy "images editor write" on public.property_images for all
  using (public.can_edit_property(property_id))
  with check (public.can_edit_property(property_id));
