-- Aba Reinos.
alter table public.entries drop constraint entries_kind_check;
alter table public.entries add constraint entries_kind_check check (kind in ('personagens','npcs','racas','clas','bestiario','magia','armas','artes-marciais','combate-armado','afiliacoes','historias','dadivas','eventos','missoes','localizacao','profissoes','maldicoes','reinos'));
