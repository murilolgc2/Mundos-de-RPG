alter table public.entries add column clan_type text check (clan_type in ('cla','familia'));
grant insert (clan_type), update (clan_type) on public.entries to authenticated;

create table public.relations (
  id uuid primary key default gen_random_uuid(),
  rpg_id uuid not null references public.rpgs on delete cascade,
  person_id uuid not null,
  relative_id uuid not null,
  role text not null check (role in ('pai','mae','filho','filha','primo','prima')),
  adopted boolean not null default false,
  degree smallint check (degree between 1 and 6),
  created_by uuid default auth.uid() references public.profiles on delete set null,
  foreign key (rpg_id, person_id) references public.entries (rpg_id, id) on delete cascade,
  foreign key (rpg_id, relative_id) references public.entries (rpg_id, id) on delete cascade,
  check (person_id <> relative_id),
  check ((role in ('primo','prima')) = (degree is not null))
);
create unique index on public.relations (rpg_id, least(person_id, relative_id), greatest(person_id, relative_id));
create index on public.relations (rpg_id, person_id);
create index on public.relations (rpg_id, relative_id);
create index on public.relations (created_by);

alter table public.relations enable row level security;
revoke all on public.relations from anon, authenticated;
grant select, delete on public.relations to authenticated;
grant insert (rpg_id, person_id, relative_id, role, adopted, degree) on public.relations to authenticated;

create policy "ver parentesco" on public.relations for select to authenticated
  using (private.is_member(rpg_id)
    and exists (select 1 from public.entries e where e.id = person_id)
    and exists (select 1 from public.entries e where e.id = relative_id));
create policy "criar parentesco" on public.relations for insert to authenticated
  with check (private.is_member(rpg_id) and created_by = (select auth.uid())
    and exists (select 1 from public.entries e where e.id = person_id and e.kind in ('personagens','npcs'))
    and exists (select 1 from public.entries e where e.id = relative_id and e.kind in ('personagens','npcs'))
    and (private.can_edit_entry(person_id) or private.can_edit_entry(relative_id)));
create policy "apagar parentesco" on public.relations for delete to authenticated
  using (private.is_member(rpg_id) and (private.can_edit_entry(person_id) or private.can_edit_entry(relative_id)));

alter publication supabase_realtime add table public.relations;
