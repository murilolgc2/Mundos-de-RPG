alter table public.rpg_members
  add column role text not null default 'jogador' check (role in ('jogador','auxiliar','adm')),
  add column sections text[] not null default '{}',
  add column gm_view boolean not null default false;
grant update (role, sections, gm_view) on public.rpg_members to authenticated;

-- Mestre (dono) ou adm: mesmas permissões de edição.
create function private.is_manager(p_rpg uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_owner(p_rpg) or exists (select 1 from public.rpg_members m
    where m.rpg_id = p_rpg and m.user_id = auth.uid() and m.role = 'adm') $$;
-- Visão de mestre: enxerga o que está oculto.
create function private.sees_hidden(p_rpg uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_owner(p_rpg) or exists (select 1 from public.rpg_members m
    where m.rpg_id = p_rpg and m.user_id = auth.uid() and m.role = 'adm' and m.gm_view) $$;
create function private.aux_can(p_rpg uuid, p_section text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rpg_members m
    where m.rpg_id = p_rpg and m.user_id = auth.uid() and m.role = 'auxiliar' and p_section = any(m.sections)) $$;
create function private.can_create(p_rpg uuid, p_kind text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_member(p_rpg) and (p_kind = 'personagens' or private.is_manager(p_rpg) or private.aux_can(p_rpg, p_kind)) $$;
create function private.can_edit_row(p_rpg uuid, p_kind text, p_created_by uuid, p_hidden boolean) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_member(p_rpg) and (not p_hidden or private.sees_hidden(p_rpg))
    and (private.is_manager(p_rpg) or private.aux_can(p_rpg, p_kind) or (p_created_by = auth.uid() and p_kind = 'personagens')) $$;
create or replace function private.can_edit_entry(p_entry uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.entries e where e.id = p_entry and private.can_edit_row(e.rpg_id, e.kind, e.created_by, e.hidden)) $$;
revoke execute on function private.is_manager(uuid), private.sees_hidden(uuid), private.aux_can(uuid,text), private.can_create(uuid,text), private.can_edit_row(uuid,text,uuid,boolean) from public, anon;
grant execute on function private.is_manager(uuid), private.sees_hidden(uuid), private.aux_can(uuid,text), private.can_create(uuid,text), private.can_edit_row(uuid,text,uuid,boolean) to authenticated;

alter policy "ver fichas" on public.entries using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id)));
alter policy "criar ficha" on public.entries with check (created_by = (select auth.uid())
  and (not hidden or private.sees_hidden(rpg_id)) and private.can_create(rpg_id, kind));
alter policy "editar ficha" on public.entries
  using (private.can_edit_row(rpg_id, kind, created_by, hidden))
  with check (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id)));
alter policy "apagar ficha" on public.entries using (private.can_edit_row(rpg_id, kind, created_by, hidden)
  and (private.is_manager(rpg_id) or created_by = (select auth.uid())));

alter policy "ver habilidades" on public.abilities using (private.is_member(rpg_id) and (private.sees_hidden(rpg_id)
  or (not hidden and (entry_id is null or exists (select 1 from public.entries e where e.id = abilities.entry_id)))));
alter policy "criar habilidade" on public.abilities with check (private.is_member(rpg_id) and created_by = (select auth.uid())
  and (not hidden or private.sees_hidden(rpg_id))
  and case when entry_id is null then private.can_create(rpg_id, 'habilidades') else private.can_edit_entry(entry_id) end);
alter policy "editar habilidade" on public.abilities
  using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id))
    and case when entry_id is null then private.can_create(rpg_id, 'habilidades') else private.can_edit_entry(entry_id) end)
  with check (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id))
    and case when entry_id is null then private.can_create(rpg_id, 'habilidades') else private.can_edit_entry(entry_id) end);
alter policy "apagar habilidade" on public.abilities using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id))
  and case when entry_id is null then private.can_create(rpg_id, 'habilidades') and (private.is_manager(rpg_id) or created_by = (select auth.uid()))
  else private.can_edit_entry(entry_id) end);

alter policy "dono edita" on public.rpgs using (private.is_manager(id)) with check (private.is_manager(id));
alter policy "dono ve o convite" on public.rpg_invites using (private.is_manager(rpg_id));
alter policy "dono troca o convite" on public.rpg_invites using (private.is_manager(rpg_id)) with check (private.is_manager(rpg_id));
alter policy "dono remove ou jogador sai" on public.rpg_members using (
  (private.is_owner(rpg_id) and user_id <> (select auth.uid()))
  or (user_id = (select auth.uid()) and not private.is_owner(rpg_id))
  or (private.is_manager(rpg_id) and role <> 'adm' and not exists (select 1 from public.rpgs r where r.id = rpg_members.rpg_id and r.owner_id = rpg_members.user_id)));
create policy "mestre define cargos" on public.rpg_members for update to authenticated
  using (private.is_owner(rpg_id) and user_id <> (select auth.uid()))
  with check (private.is_owner(rpg_id));

alter policy "imagens ver" on storage.objects using (bucket_id = 'imagens' and private.is_member(private.folder_rpg(name))
  and (owner_id = (select auth.uid())::text or private.sees_hidden(private.folder_rpg(name))
    or exists (select 1 from public.entries e where e.image_path = objects.name)
    or exists (select 1 from public.abilities a where a.image_path = objects.name)));
alter policy "imagens apagar" on storage.objects using (bucket_id = 'imagens' and private.is_member(private.folder_rpg(name))
  and (owner_id = (select auth.uid())::text or private.is_manager(private.folder_rpg(name))));

alter table public.relations drop constraint relations_role_check;
alter table public.relations add constraint relations_role_check
  check (role in ('pai','mae','filho','filha','primo','prima','esposo','esposa','ex_esposo','ex_esposa','amante'));
-- Primos podem também ser um casal: a unicidade vale dentro de cada grupo.
drop index public.relations_rpg_id_least_greatest_idx;
create unique index relations_um_por_par on public.relations
  (rpg_id, least(person_id, relative_id), greatest(person_id, relative_id), (role in ('esposo','esposa','ex_esposo','ex_esposa','amante')));
