create table public.entries (
  id uuid primary key default gen_random_uuid(),
  rpg_id uuid not null references public.rpgs on delete cascade,
  kind text not null check (kind in ('personagens','npcs','racas','clas','bestiario','magia','armas','artes-marciais','combate-armado')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 20000),
  image_path text,
  race_id uuid,
  clan_id uuid,
  hidden boolean not null default false,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  updated_at timestamptz not null default now(),
  unique (rpg_id, id),
  foreign key (rpg_id, race_id) references public.entries (rpg_id, id) on delete set null (race_id),
  foreign key (rpg_id, clan_id) references public.entries (rpg_id, id) on delete set null (clan_id),
  check (image_path is null or image_path like rpg_id::text || '/%')
);
create table public.abilities (
  id uuid primary key default gen_random_uuid(),
  rpg_id uuid not null references public.rpgs on delete cascade,
  entry_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  type text not null check (type in ('Passivo','Suporte','Controle','Ataque')),
  description text not null default '' check (char_length(description) <= 5000),
  image_path text,
  hidden boolean not null default false,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (rpg_id, entry_id) references public.entries (rpg_id, id) on delete cascade,
  check (image_path is null or image_path like rpg_id::text || '/%')
);
create index on public.entries (rpg_id, kind);
create index on public.entries (rpg_id, race_id);
create index on public.entries (rpg_id, clan_id);
create index on public.entries (created_by);
create index on public.abilities (rpg_id, entry_id);
create index on public.abilities (created_by);
create index on public.entries (image_path);
create index on public.abilities (image_path);

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
create trigger touch before update on public.entries for each row execute function private.touch();
create trigger touch before update on public.abilities for each row execute function private.touch();

create function private.can_edit_entry(p_entry uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.entries e where e.id = p_entry and private.is_member(e.rpg_id)
    and (private.is_owner(e.rpg_id) or (e.created_by = auth.uid() and not e.hidden)))
$$;
revoke execute on function private.can_edit_entry(uuid), private.touch() from public, anon;
grant execute on function private.can_edit_entry(uuid) to authenticated;

alter table public.entries enable row level security;
alter table public.abilities enable row level security;
revoke all on public.entries, public.abilities from anon, authenticated;
grant select, delete on public.entries, public.abilities to authenticated;
grant insert (rpg_id, kind, name, description, image_path, race_id, clan_id, hidden),
      update (name, description, image_path, race_id, clan_id, hidden) on public.entries to authenticated;
grant insert (rpg_id, entry_id, name, type, description, image_path, hidden),
      update (name, type, description, image_path, hidden) on public.abilities to authenticated;

create policy "ver fichas" on public.entries for select to authenticated
  using (private.is_member(rpg_id) and (not hidden or private.is_owner(rpg_id)));
create policy "criar ficha" on public.entries for insert to authenticated
  with check (private.is_member(rpg_id) and created_by = (select auth.uid()) and (not hidden or private.is_owner(rpg_id)));
create policy "editar ficha" on public.entries for update to authenticated
  using (private.is_member(rpg_id) and (created_by = (select auth.uid()) or private.is_owner(rpg_id)))
  with check (private.is_member(rpg_id) and (not hidden or private.is_owner(rpg_id)));
create policy "apagar ficha" on public.entries for delete to authenticated
  using (private.is_member(rpg_id) and (created_by = (select auth.uid()) or private.is_owner(rpg_id)));

create policy "ver habilidades" on public.abilities for select to authenticated
  using (private.is_member(rpg_id) and (private.is_owner(rpg_id) or (not hidden
    and (entry_id is null or exists (select 1 from public.entries e where e.id = entry_id)))));
create policy "criar habilidade" on public.abilities for insert to authenticated
  with check (private.is_member(rpg_id) and created_by = (select auth.uid()) and (not hidden or private.is_owner(rpg_id))
    and (entry_id is null or private.can_edit_entry(entry_id)));
create policy "editar habilidade" on public.abilities for update to authenticated
  using (private.is_member(rpg_id) and (private.is_owner(rpg_id) or created_by = (select auth.uid())
    or (entry_id is not null and private.can_edit_entry(entry_id))))
  with check (private.is_member(rpg_id) and (not hidden or private.is_owner(rpg_id)));
create policy "apagar habilidade" on public.abilities for delete to authenticated
  using (private.is_member(rpg_id) and (private.is_owner(rpg_id) or created_by = (select auth.uid())
    or (entry_id is not null and private.can_edit_entry(entry_id))));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', false, 5242880, array['image/png','image/jpeg','image/webp','image/gif']);

create function private.folder_rpg(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_name, '/', 1)::uuid end
$$;
grant execute on function private.folder_rpg(text) to authenticated;

create policy "imagens ver" on storage.objects for select to authenticated using (
  bucket_id = 'imagens' and private.is_member(private.folder_rpg(name)) and (
    owner_id = (select auth.uid())::text or private.is_owner(private.folder_rpg(name))
    or exists (select 1 from public.entries e where e.image_path = objects.name)
    or exists (select 1 from public.abilities a where a.image_path = objects.name)));
create policy "imagens enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'imagens' and private.is_member(private.folder_rpg(name)));
create policy "imagens apagar" on storage.objects for delete to authenticated using (
  bucket_id = 'imagens' and private.is_member(private.folder_rpg(name))
  and (owner_id = (select auth.uid())::text or private.is_owner(private.folder_rpg(name))));

alter publication supabase_realtime add table public.entries, public.abilities;
