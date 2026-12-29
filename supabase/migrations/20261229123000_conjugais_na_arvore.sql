-- Viúvos, sogros e cunhados (atuais e ex).
alter table public.relations drop constraint relations_role_check;
alter table public.relations add constraint relations_role_check
  check (role in ('pai','mae','filho','filha','primo','prima','tio','tia','avo','avo_f','bisavo','bisavo_f','tataravo','tataravo_f','esposo','esposa','ex_esposo','ex_esposa','viuvo','viuva','amante','sogro','sogra','ex_sogro','ex_sogra','cunhado','cunhada','ex_cunhado','ex_cunhada','irmao','irma','criador','criacao'));
drop index public.relations_um_por_par;
create unique index relations_um_por_par on public.relations (rpg_id, least(person_id, relative_id), greatest(person_id, relative_id),
  (case when role in ('esposo','esposa','ex_esposo','ex_esposa','viuvo','viuva','amante') then 1 when role in ('criador','criacao') then 2
    when role in ('sogro','sogra','ex_sogro','ex_sogra','cunhado','cunhada','ex_cunhado','ex_cunhada') then 3 else 0 end));
