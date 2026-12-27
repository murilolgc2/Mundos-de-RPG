-- Aba Localizações: cada local pode ter um mapa, com pins postos pela mesa.
alter table public.entries drop constraint entries_kind_check;
alter table public.entries add constraint entries_kind_check check (kind in ('personagens','npcs','racas','clas','bestiario','magia','armas','artes-marciais','combate-armado','afiliacoes','historias','dadivas','eventos','missoes','localizacao'));
alter table public.entries add column map_path text check (map_path is null or map_path like rpg_id::text || '/%');
grant insert (map_path), update (map_path) on public.entries to authenticated;
create index on public.entries (map_path);

create table public.pins (
  id uuid primary key default gen_random_uuid(),
  rpg_id uuid not null references public.rpgs on delete cascade,
  entry_id uuid not null,
  x numeric(6,3) not null check (x between 0 and 100),
  y numeric(6,3) not null check (y between 0 and 100),
  type text not null default 'local' check (type in ('local','cidade','perigo','missao','tesouro','personagem','nota')),
  text text not null default '' check (char_length(text) <= 2000),
  target_id uuid,
  hidden boolean not null default false,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (rpg_id, entry_id) references public.entries (rpg_id, id) on delete cascade,
  foreign key (rpg_id, target_id) references public.entries (rpg_id, id) on delete set null (target_id)
);
create index on public.pins (rpg_id, entry_id);
create index on public.pins (rpg_id, target_id);
create index on public.pins (created_by);
create trigger touch before update on public.pins for each row execute function private.touch();

alter table public.pins enable row level security;
revoke all on public.pins from anon, authenticated;
grant select, delete on public.pins to authenticated;
grant insert (rpg_id, entry_id, x, y, type, text, target_id, hidden), update (x, y, type, text, target_id, hidden) on public.pins to authenticated;

-- Quem vê o local vê os pins; qualquer participante põe o seu; mexe nele quem pôs ou quem edita o local.
create policy "ver pins" on public.pins for select to authenticated
  using (private.is_member(rpg_id) and (private.sees_hidden(rpg_id)
    or (not hidden and exists (select 1 from public.entries e where e.id = pins.entry_id))));
create policy "criar pin" on public.pins for insert to authenticated
  with check (private.is_member(rpg_id) and created_by = (select auth.uid())
    and (not hidden or private.sees_hidden(rpg_id))
    and exists (select 1 from public.entries e where e.id = pins.entry_id and e.kind = 'localizacao'));
create policy "editar pin" on public.pins for update to authenticated
  using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id))
    and (created_by = (select auth.uid()) or private.can_edit_entry(entry_id)))
  with check (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id)));
create policy "apagar pin" on public.pins for delete to authenticated
  using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id))
    and (created_by = (select auth.uid()) or private.can_edit_entry(entry_id)));

alter policy "imagens ver" on storage.objects using (bucket_id = 'imagens' and private.is_member(private.folder_rpg(name))
  and (owner_id = (select auth.uid())::text or private.sees_hidden(private.folder_rpg(name))
    or exists (select 1 from public.entries e where e.image_path = objects.name or e.alt_image_path = objects.name or e.map_path = objects.name)
    or exists (select 1 from public.abilities a where a.image_path = objects.name)));

alter publication supabase_realtime add table public.pins;
