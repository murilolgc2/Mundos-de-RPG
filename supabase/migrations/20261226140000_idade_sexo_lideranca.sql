grant insert (sheet) on public.entries to authenticated;
create unique index um_fundador_por_cla on public.entries (clan_id)
  where clan_id is not null and sheet->>'lideranca' = 'fundador';
create unique index um_chefe_vivo_por_cla on public.entries (clan_id)
  where clan_id is not null and sheet->>'lideranca' in ('chefe','fundador') and coalesce(sheet->>'estado','') <> 'morto';
