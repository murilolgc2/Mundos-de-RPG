-- Profissões e maldições viram fichas; habilidades ganham etiqueta, podem ficar umas dentro das outras e mudam de tipos.
alter table public.entries drop constraint entries_kind_check;
alter table public.entries add constraint entries_kind_check check (kind in ('personagens','npcs','racas','clas','bestiario','magia','armas','artes-marciais','combate-armado','afiliacoes','historias','dadivas','eventos','missoes','localizacao','profissoes','maldicoes'));

alter table public.abilities drop constraint abilities_type_check;
update public.abilities set type = 'Auxiliar' where type = 'Suporte';
alter table public.abilities add constraint abilities_type_check check (type in ('Passivo','Auxiliar','Controle','Ataque','Transformação'));
alter table public.abilities drop constraint abilities_category_check;
alter table public.abilities add constraint abilities_category_check check (category in ('magia','artes-marciais','profissoes','genetica','dadivas','maldicoes','combate-armado'));
alter table public.abilities add column tag text check (tag in ('feitico','livre','tecnica','estilo'));
alter table public.abilities add column parent_id uuid references public.abilities on delete set null;
create index on public.abilities (parent_id);
grant insert (tag, parent_id), update (tag, parent_id) on public.abilities to authenticated;

create or replace function private.ability_origin() returns trigger language plpgsql security definer set search_path = '' as $$
declare k text; p public.abilities%rowtype;
begin
  -- Quem está dentro de outra acompanha a origem dela.
  if new.parent_id is not null and (tg_op = 'INSERT' or new.parent_id is distinct from old.parent_id
      or new.entry_id is distinct from old.entry_id or new.category is distinct from old.category) then
    select * into p from public.abilities where id = new.parent_id;
    if p.rpg_id is distinct from new.rpg_id or coalesce(p.tag, '') not in ('livre','estilo') then
      raise exception 'Só magia livre ou estilo de luta pode ter outras dentro.' using errcode = 'check_violation';
    end if;
    if exists (with recursive up as (select a.id, a.parent_id from public.abilities a where a.id = new.parent_id
        union select a.id, a.parent_id from public.abilities a join up on a.id = up.parent_id) select 1 from up where up.id = new.id) then
      raise exception 'Uma habilidade não pode ficar dentro dela mesma.' using errcode = 'check_violation';
    end if;
    new.entry_id := p.entry_id;
    new.category := p.category;
  end if;
  if tg_op = 'UPDATE' and coalesce(new.tag, '') not in ('livre','estilo') and exists (select 1 from public.abilities c where c.parent_id = new.id) then
    raise exception 'Há habilidades dentro desta; ela precisa continuar magia livre ou estilo.' using errcode = 'check_violation';
  end if;
  select e.kind into k from public.entries e where e.id = new.entry_id;
  if k is null then return new; end if;
  if (tg_op = 'INSERT' or new.entry_id is distinct from old.entry_id)
     and k not in ('racas','artes-marciais','clas','personagens','npcs','armas','combate-armado','dadivas','maldicoes','magia','profissoes') then
    raise exception 'Esta ficha não pode ser origem de habilidade.' using errcode = 'check_violation';
  end if;
  if k in ('magia','artes-marciais','combate-armado','dadivas','maldicoes','profissoes') then new.category := k; end if;
  return new;
end $$;

create function private.ability_children() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.entry_id is distinct from old.entry_id or new.category is distinct from old.category then
    update public.abilities set entry_id = new.entry_id, category = new.category where parent_id = new.id;
  end if;
  return null;
end $$;
revoke execute on function private.ability_children() from public, anon, authenticated;
create trigger ability_children after update on public.abilities for each row execute function private.ability_children();
