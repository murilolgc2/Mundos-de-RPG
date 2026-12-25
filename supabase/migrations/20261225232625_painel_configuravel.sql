alter table public.rpgs add column dashboard jsonb not null default '[]'
  check (jsonb_typeof(dashboard) = 'array' and jsonb_array_length(dashboard) <= 12);
grant update (dashboard) on public.rpgs to authenticated;
