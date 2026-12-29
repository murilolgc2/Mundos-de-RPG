-- Habilidade de clã ou família que só a linhagem do líder, ou uma raça, pode ter.
alter table public.abilities add column heir_only boolean not null default false;
alter table public.abilities add column heir_race_id uuid references public.entries on delete set null;
create index on public.abilities (heir_race_id);
grant insert (heir_only, heir_race_id), update (heir_only, heir_race_id) on public.abilities to authenticated;
