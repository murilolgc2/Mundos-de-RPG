-- A origem de uma habilidade só pode ser de certos tipos de ficha, e as fichas de poder dão a categoria.
create function private.ability_origin() returns trigger language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select e.kind into k from public.entries e where e.id = new.entry_id;
  if k is null then return new; end if;
  if (tg_op = 'INSERT' or new.entry_id is distinct from old.entry_id)
     and k not in ('racas','artes-marciais','clas','personagens','npcs','armas','combate-armado','dadivas','magia') then
    raise exception 'Esta ficha não pode ser origem de habilidade.' using errcode = 'check_violation';
  end if;
  if k in ('magia','artes-marciais','combate-armado','dadivas') then new.category := k; end if;
  return new;
end $$;
revoke execute on function private.ability_origin() from public, anon, authenticated;
create trigger ability_origin before insert or update on public.abilities for each row execute function private.ability_origin();
