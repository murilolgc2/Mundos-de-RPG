-- Abas Economia e Idiomas. A ficha de um idioma guarda as letras recortadas, por isso pode ser maior.
alter table public.entries drop constraint entries_kind_check;
alter table public.entries add constraint entries_kind_check check (kind in ('personagens', 'npcs', 'racas', 'clas', 'bestiario', 'magia', 'armas', 'artes-marciais', 'combate-armado', 'afiliacoes', 'historias', 'dadivas', 'eventos', 'missoes', 'localizacao', 'profissoes', 'maldicoes', 'reinos', 'economia', 'idiomas'));
alter table public.entries drop constraint entries_sheet_check;
alter table public.entries add constraint entries_sheet_check check (jsonb_typeof(sheet) = 'object' and pg_column_size(sheet) <= case when kind = 'idiomas' then 150000 else 30000 end);
