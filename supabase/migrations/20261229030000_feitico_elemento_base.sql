-- Todo feitiço tem um elemento base: a própria origem, quando ela é um elemento, ou o escolhido.
alter table public.abilities add column element_id uuid references public.entries on delete set null;
create index on public.abilities (element_id);
grant insert (element_id), update (element_id) on public.abilities to authenticated;

create function private.ability_element() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.entries e where e.id = new.entry_id and e.kind = 'magia') then
    new.element_id := new.entry_id;
  elsif new.category is distinct from 'magia' then
    new.element_id := null;
  elsif new.element_id is not null and not exists (select 1 from public.entries e
      where e.id = new.element_id and e.kind = 'magia' and e.rpg_id = new.rpg_id) then
    raise exception 'O elemento base precisa ser um elemento deste mundo.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function private.ability_element() from public, anon, authenticated;
-- O nome vem depois de ability_origin, que ajusta a origem e a categoria primeiro.
create trigger ability_zelement before insert or update of entry_id, element_id, category, parent_id on public.abilities
  for each row execute function private.ability_element();

update public.abilities a set element_id = a.entry_id from public.entries e where e.id = a.entry_id and e.kind = 'magia';
