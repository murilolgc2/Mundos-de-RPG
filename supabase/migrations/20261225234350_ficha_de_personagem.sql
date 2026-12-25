alter table public.entries add column sheet jsonb not null default '{}'
  check (jsonb_typeof(sheet) = 'object' and pg_column_size(sheet) <= 30000);
grant update (sheet) on public.entries to authenticated;
