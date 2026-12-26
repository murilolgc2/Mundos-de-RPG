-- Jogador cria (e cuida do que criou) personagens, NPCs, clãs e famílias, equipamentos, afiliações e livros de história.
create function private.player_kind(p_kind text) returns boolean language sql immutable set search_path = '' as $$
  select p_kind in ('personagens','npcs','clas','armas','afiliacoes','historias') $$;
revoke execute on function private.player_kind(text) from public, anon;
grant execute on function private.player_kind(text) to authenticated;

create or replace function private.can_create(p_rpg uuid, p_kind text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_member(p_rpg) and (private.player_kind(p_kind) or private.is_manager(p_rpg) or private.aux_can(p_rpg, p_kind)) $$;
create or replace function private.can_edit_row(p_rpg uuid, p_kind text, p_created_by uuid, p_hidden boolean) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_member(p_rpg) and (not p_hidden or private.sees_hidden(p_rpg))
    and (private.is_manager(p_rpg) or private.aux_can(p_rpg, p_kind) or (p_created_by = auth.uid() and private.player_kind(p_kind))) $$;

-- Foco e zoom da miniatura: {"x":0-100,"y":0-100,"z":1-4}.
alter table public.entries add column crop jsonb not null default '{}' check (jsonb_typeof(crop) = 'object' and pg_column_size(crop) <= 200);
alter table public.abilities add column crop jsonb not null default '{}' check (jsonb_typeof(crop) = 'object' and pg_column_size(crop) <= 200);
grant insert (crop), update (crop) on public.entries to authenticated;
grant insert (crop), update (crop) on public.abilities to authenticated;
