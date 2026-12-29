-- Status a mais que a habilidade de transformação dá: {"forca": 2, ...}.
alter table public.abilities add column bonus jsonb not null default '{}' check (jsonb_typeof(bonus) = 'object' and pg_column_size(bonus) <= 300);
grant insert (bonus), update (bonus) on public.abilities to authenticated;
