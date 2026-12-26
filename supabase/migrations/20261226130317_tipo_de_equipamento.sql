alter table public.entries add column item_type text check (item_type in ('arma','armadura','artefato'));
grant insert (item_type), update (item_type) on public.entries to authenticated;
