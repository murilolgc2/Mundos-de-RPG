create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'Aventureiro',
  avatar_url text
);
create table public.rpgs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  created_at timestamptz not null default now()
);
create table public.rpg_members (
  rpg_id uuid not null references public.rpgs on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (rpg_id, user_id)
);
create table public.rpg_invites (
  rpg_id uuid primary key references public.rpgs on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', '')
);
create index on public.rpgs (owner_id);
create index on public.rpg_members (user_id);

create function private.is_member(p_rpg uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rpg_members m where m.rpg_id = p_rpg and m.user_id = auth.uid())
$$;
create function private.is_owner(p_rpg uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rpgs r where r.id = p_rpg and r.owner_id = auth.uid())
$$;
create function private.shares_rpg(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rpg_members a join public.rpg_members b using (rpg_id)
                 where a.user_id = auth.uid() and b.user_id = p_user)
$$;

create function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, avatar_url) values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', 'Aventureiro'),
    new.raw_user_meta_data->>'avatar_url');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.new_user();

create function private.new_rpg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.rpg_members (rpg_id, user_id) values (new.id, new.owner_id);
  insert into public.rpg_invites (rpg_id) values (new.id);
  return new;
end $$;
create trigger on_rpg_created after insert on public.rpgs
  for each row execute function private.new_rpg();

create function private.join_rpg(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_rpg uuid;
begin
  if auth.uid() is null then raise exception 'login necessario'; end if;
  select rpg_id into v_rpg from public.rpg_invites where code = p_code;
  if v_rpg is null then raise exception 'convite_invalido'; end if;
  insert into public.rpg_members (rpg_id, user_id) values (v_rpg, auth.uid()) on conflict do nothing;
  return v_rpg;
end $$;
create function public.join_rpg(p_code text) returns uuid
language sql security invoker set search_path = '' as $$ select private.join_rpg(p_code) $$;

create function public.rotate_invite(p_rpg uuid) returns text
language sql security invoker set search_path = '' as $$
  update public.rpg_invites set code = replace(gen_random_uuid()::text, '-', '')
  where rpg_id = p_rpg returning code
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_member(uuid), private.is_owner(uuid), private.shares_rpg(uuid), private.join_rpg(text) to authenticated;
revoke execute on function public.join_rpg(text), public.rotate_invite(uuid) from public, anon;
grant execute on function public.join_rpg(text), public.rotate_invite(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.rpgs enable row level security;
alter table public.rpg_members enable row level security;
alter table public.rpg_invites enable row level security;

revoke all on public.profiles, public.rpgs, public.rpg_members, public.rpg_invites from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant select, delete on public.rpgs to authenticated;
grant insert (name, description), update (name, description) on public.rpgs to authenticated;
grant select, delete on public.rpg_members to authenticated;
grant select, update (code) on public.rpg_invites to authenticated;

create policy "ver perfis do grupo" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_rpg(id));
create policy "editar o proprio perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ver meus rpgs" on public.rpgs for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_member(id));
create policy "criar rpg" on public.rpgs for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "dono edita" on public.rpgs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "dono apaga" on public.rpgs for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "ver membros" on public.rpg_members for select to authenticated
  using (private.is_member(rpg_id));
create policy "dono remove ou jogador sai" on public.rpg_members for delete to authenticated
  using (
    (private.is_owner(rpg_id) and user_id <> (select auth.uid()))
    or (user_id = (select auth.uid()) and not private.is_owner(rpg_id))
  );

create policy "dono ve o convite" on public.rpg_invites for select to authenticated
  using (private.is_owner(rpg_id));
create policy "dono troca o convite" on public.rpg_invites for update to authenticated
  using (private.is_owner(rpg_id)) with check (private.is_owner(rpg_id));

alter publication supabase_realtime add table public.rpgs, public.rpg_members;
