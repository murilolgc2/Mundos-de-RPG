grant update (entry_id) on public.abilities to authenticated;
alter policy "editar habilidade" on public.abilities
  with check (private.is_member(rpg_id) and (not hidden or private.is_owner(rpg_id))
    and (entry_id is null or private.can_edit_entry(entry_id)));
