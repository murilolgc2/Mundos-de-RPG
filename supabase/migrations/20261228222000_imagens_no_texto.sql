-- Quem pode ler o texto pode ver as imagens postas no meio dele (as regras das tabelas continuam valendo).
alter policy "imagens ver" on storage.objects using (bucket_id = 'imagens' and private.is_member(private.folder_rpg(name))
  and (owner_id = (select auth.uid())::text or private.sees_hidden(private.folder_rpg(name))
    or exists (select 1 from public.entries e where e.image_path = objects.name or e.alt_image_path = objects.name or e.map_path = objects.name or objects.name = any (e.form_images))
    or exists (select 1 from public.abilities a where a.image_path = objects.name)
    or exists (select 1 from public.entries e where e.rpg_id = private.folder_rpg(objects.name) and strpos(e.description, '<img:' || objects.name || '>') > 0)
    or exists (select 1 from public.abilities a where a.rpg_id = private.folder_rpg(objects.name) and strpos(a.description, '<img:' || objects.name || '>') > 0)
    or exists (select 1 from public.stories s where s.rpg_id = private.folder_rpg(objects.name) and strpos(s.body, '<img:' || objects.name || '>') > 0)));
