-- Só mestre ou adm liberam uma forma para os jogadores.
create function private.entry_released_forms() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_manager(new.rpg_id)
     and coalesce(new.sheet->'formas_liberadas', '[]') is distinct from coalesce(case when tg_op = 'UPDATE' then old.sheet->'formas_liberadas' end, '[]') then
    raise exception 'Só o mestre ou adm libera uma forma.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
revoke execute on function private.entry_released_forms() from public, anon, authenticated;
create trigger entry_released_forms before insert or update on public.entries for each row execute function private.entry_released_forms();
