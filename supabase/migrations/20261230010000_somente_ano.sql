-- A linha do tempo passa a contar só o ano: o mês das histórias deixa de ser obrigatório.
alter table public.stories
  alter column start_month drop not null,
  drop constraint stories_check,
  drop constraint stories_check1,
  add constraint stories_end_year_order check (end_year is null or end_year >= start_year);
