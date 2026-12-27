alter table public.relations drop constraint relations_role_check;
alter table public.relations add constraint relations_role_check
  check (role in ('pai','mae','filho','filha','primo','prima','tio','tia','esposo','esposa','ex_esposo','ex_esposa','amante','irmao','irma','criador','criacao'));
