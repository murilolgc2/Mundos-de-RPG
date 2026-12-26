alter table public.entries drop constraint entries_kind_check;
alter table public.entries add constraint entries_kind_check check (kind in ('personagens','npcs','racas','clas','bestiario','magia','armas','artes-marciais','combate-armado','afiliacoes','historias'));

alter table public.rpgs add column calendar jsonb not null default '{}' check (jsonb_typeof(calendar) = 'object' and pg_column_size(calendar) <= 4000);
grant update (calendar) on public.rpgs to authenticated;

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  rpg_id uuid not null references public.rpgs on delete cascade,
  entry_id uuid not null,
  category text check (category in ('origem','passado','trajetoria')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 40000),
  start_year int not null check (start_year between -9999999 and 9999999),
  start_month int not null check (start_month between 1 and 12),
  end_year int check (end_year between -9999999 and 9999999),
  end_month int check (end_month between 1 and 12),
  hidden boolean not null default false,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (rpg_id, entry_id) references public.entries (rpg_id, id) on delete cascade,
  check ((end_year is null) = (end_month is null)),
  check (end_year is null or (end_year, end_month) >= (start_year, start_month))
);
create index on public.stories (rpg_id, entry_id);
create index on public.stories (created_by);
create trigger touch before update on public.stories for each row execute function private.touch();

alter table public.stories enable row level security;
revoke all on public.stories from anon, authenticated;
grant select, delete on public.stories to authenticated;
grant insert (rpg_id, entry_id, category, title, body, start_year, start_month, end_year, end_month, hidden),
      update (category, title, body, start_year, start_month, end_year, end_month, hidden) on public.stories to authenticated;

create policy "ver historias" on public.stories for select to authenticated
  using (private.is_member(rpg_id) and (private.sees_hidden(rpg_id)
    or (not hidden and exists (select 1 from public.entries e where e.id = stories.entry_id))));
create policy "criar historia" on public.stories for insert to authenticated
  with check (private.is_member(rpg_id) and created_by = (select auth.uid())
    and (not hidden or private.sees_hidden(rpg_id)) and private.can_edit_entry(entry_id));
create policy "editar historia" on public.stories for update to authenticated
  using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id)) and private.can_edit_entry(entry_id))
  with check (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id)) and private.can_edit_entry(entry_id));
create policy "apagar historia" on public.stories for delete to authenticated
  using (private.is_member(rpg_id) and (not hidden or private.sees_hidden(rpg_id)) and private.can_edit_entry(entry_id));

alter publication supabase_realtime add table public.stories;
