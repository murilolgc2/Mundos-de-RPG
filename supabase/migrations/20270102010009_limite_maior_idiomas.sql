-- Um idioma com letras, sílabas, katakana e kanji passa dos 150 mil.
alter table public.entries drop constraint entries_sheet_check;
alter table public.entries add constraint entries_sheet_check check (jsonb_typeof(sheet) = 'object' and pg_column_size(sheet) <= case when kind = 'idiomas' then 1000000 else 30000 end);
