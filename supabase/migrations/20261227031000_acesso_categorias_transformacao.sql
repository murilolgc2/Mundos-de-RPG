-- Aba Dádivas e Maldições, item comum e categoria própria da habilidade.
alter table public.entries drop constraint entries_kind_check;
alter table public.entries add constraint entries_kind_check check (kind in ('personagens','npcs','racas','clas','bestiario','magia','armas','artes-marciais','combate-armado','afiliacoes','historias','dadivas'));
alter table public.entries drop constraint entries_item_type_check;
alter table public.entries add constraint entries_item_type_check check (item_type in ('arma','armadura','artefato','item'));
alter table public.abilities add column category text check (category in ('magia','artes-marciais','combate-armado','dadivas'));
grant insert (category), update (category) on public.abilities to authenticated;

-- Imagem do personagem transformado e origem de fichas copiadas de outro mundo.
alter table public.entries add column alt_image_path text check (alt_image_path is null or alt_image_path like rpg_id::text || '/%');
alter table public.entries add column source_id uuid;
alter table public.abilities add column source_id uuid;
grant insert (alt_image_path, source_id), update (alt_image_path, source_id) on public.entries to authenticated;
grant insert (source_id), update (source_id) on public.abilities to authenticated;
create index on public.entries (alt_image_path);

-- O mestre (ou adm) dá a um jogador o acesso a uma ficha específica: ele vê e edita, mesmo que esteja oculta.
create table public.entry_access (
  entry_id uuid not null,
  user_id uuid not null,
  rpg_id uuid not null references public.rpgs on delete cascade,
  primary key (entry_id, user_id),
  foreign key (rpg_id, entry_id) references public.entries (rpg_id, id) on delete cascade,
  foreign key (rpg_id, user_id) references public.rpg_members (rpg_id, user_id) on delete cascade
);
create index on public.entry_access (rpg_id, user_id);
create index on public.entry_access (user_id);
alter table public.entry_access enable row level security;
revoke all on public.entry_access from anon, authenticated;
grant select, delete, insert (entry_id, user_id, rpg_id) on public.entry_access to authenticated;

create function private.granted(p_entry uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.entry_access a where a.entry_id = p_entry and a.user_id = auth.uid()) $$;
revoke execute on function private.granted(uuid) from public, anon;
grant execute on function private.granted(uuid) to authenticated;

create policy "ver acessos" on public.entry_access for select to authenticated
  using (user_id = (select auth.uid()) or private.is_manager(rpg_id));
create policy "dar acesso" on public.entry_access for insert to authenticated
  with check (private.is_manager(rpg_id) and private.can_edit_entry(entry_id));
create policy "tirar acesso" on public.entry_access for delete to authenticated using (private.is_manager(rpg_id));

create or replace function private.can_edit_entry(p_entry uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.entries e where e.id = p_entry
    and (private.can_edit_row(e.rpg_id, e.kind, e.created_by, e.hidden) or private.granted(e.id))) $$;
alter policy "ver fichas" on public.entries using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id) or private.granted(id)));
alter policy "editar ficha" on public.entries
  using (private.can_edit_row(rpg_id, kind, created_by, hidden) or private.granted(id))
  with check (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id) or private.granted(id)));

-- Só quem tem visão de mestre esconde ou revela; só mestre e adm trocam entre Personagem e NPC.
create function private.guard_entry() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if new.hidden is distinct from old.hidden and not private.sees_hidden(old.rpg_id) then
      raise exception 'so o mestre muda a visibilidade' using errcode = '42501';
    end if;
    if new.kind is distinct from old.kind and not (private.is_manager(old.rpg_id) and old.kind in ('personagens','npcs') and new.kind in ('personagens','npcs')) then
      raise exception 'troca de tipo nao permitida' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
revoke execute on function private.guard_entry() from public, anon;
create trigger guard before update on public.entries for each row execute function private.guard_entry();
grant update (kind) on public.entries to authenticated;

-- Ocultos que o mestre colocou numa ficha visível: o jogador recebe só o nome, sem foto nem texto.
create function private.hidden_names(p_rpg uuid) returns table (id uuid, kind text, name text, item_type text, clan_type text)
language sql stable security definer set search_path = '' as $$
  with seen as (
    select e.* from public.entries e where e.rpg_id = p_rpg and private.is_member(p_rpg)
      and (not e.hidden or private.sees_hidden(p_rpg) or private.granted(e.id))
  ), people as (
    select concat_ws(' ', s.race_id, s.clan_id, s.sheet::text) as refs from seen s where s.kind in ('personagens','npcs')
  ), direct as (
    select e.* from public.entries e where e.rpg_id = p_rpg and e.hidden and not exists (select 1 from seen s where s.id = e.id)
      and exists (select 1 from people p where position(e.id::text in p.refs) > 0)
  )
  select d.id, d.kind, d.name, d.item_type, d.clan_type from direct d
  union
  -- a raça principal de uma sub-raça que aparece na ficha
  select e.id, e.kind, e.name, e.item_type, e.clan_type from public.entries e
    where e.rpg_id = p_rpg and e.hidden and private.is_member(p_rpg) and not exists (select 1 from seen s where s.id = e.id)
      and exists (select 1 from direct d where d.kind = 'racas' and d.sheet->>'origem_id' = e.id::text
        union all select 1 from seen s join people p on position(s.id::text in p.refs) > 0 where s.kind = 'racas' and s.sheet->>'origem_id' = e.id::text)
  union
  select a.id, 'habilidade', a.name, null, null from public.abilities a
    where a.rpg_id = p_rpg and a.hidden and private.is_member(p_rpg) and not private.sees_hidden(p_rpg)
      and exists (select 1 from people p where position(a.id::text in p.refs) > 0)
$$;
create function public.hidden_names(p_rpg uuid) returns table (id uuid, kind text, name text, item_type text, clan_type text)
language sql stable security invoker set search_path = '' as $$ select * from private.hidden_names(p_rpg) $$;
revoke execute on function private.hidden_names(uuid), public.hidden_names(uuid) from public, anon;
grant execute on function private.hidden_names(uuid), public.hidden_names(uuid) to authenticated;
grant execute on function private.guard_entry() to authenticated;

alter policy "imagens ver" on storage.objects using (bucket_id = 'imagens' and private.is_member(private.folder_rpg(name))
  and (owner_id = (select auth.uid())::text or private.sees_hidden(private.folder_rpg(name))
    or exists (select 1 from public.entries e where e.image_path = objects.name or e.alt_image_path = objects.name)
    or exists (select 1 from public.abilities a where a.image_path = objects.name)));

-- Irmãos e a relação Criador/Criação (que também liga raças e criaturas).
alter table public.relations drop constraint relations_role_check;
alter table public.relations add constraint relations_role_check
  check (role in ('pai','mae','filho','filha','primo','prima','esposo','esposa','ex_esposo','ex_esposa','amante','irmao','irma','criador','criacao'));
drop index public.relations_um_por_par;
create unique index relations_um_por_par on public.relations (rpg_id, least(person_id, relative_id), greatest(person_id, relative_id),
  (case when role in ('esposo','esposa','ex_esposo','ex_esposa','amante') then 1 when role in ('criador','criacao') then 2 else 0 end));
alter policy "criar parentesco" on public.relations
  with check (private.is_member(rpg_id) and created_by = (select auth.uid())
    and exists (select 1 from public.entries e where e.id = person_id and (e.kind in ('personagens','npcs') or (role in ('criador','criacao') and e.kind in ('racas','bestiario'))))
    and exists (select 1 from public.entries e where e.id = relative_id and (e.kind in ('personagens','npcs') or (role in ('criador','criacao') and e.kind in ('racas','bestiario'))))
    and (private.can_edit_entry(person_id) or private.can_edit_entry(relative_id)));

alter publication supabase_realtime add table public.entry_access;
