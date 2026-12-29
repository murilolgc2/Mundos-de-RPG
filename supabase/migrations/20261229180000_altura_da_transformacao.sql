-- Habilidade de transformação diz a altura da forma transformada (em cm).
alter table public.abilities add column altura_min integer check (altura_min between 1 and 1000000);
alter table public.abilities add column altura_max integer check (altura_max between 1 and 1000000);
alter table public.abilities add constraint abilities_altura_check check (altura_min <= altura_max);
grant insert (altura_min, altura_max), update (altura_min, altura_max) on public.abilities to authenticated;
