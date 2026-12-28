-- Uma magia livre pode também ser um elemento.
alter table public.abilities add column element boolean not null default false;
alter table public.abilities add constraint abilities_element_check check (not element or coalesce(tag, '') = 'livre');
grant insert (element), update (element) on public.abilities to authenticated;
