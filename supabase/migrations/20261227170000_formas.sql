-- Imagens das formas 3 em diante e o número de formas, que num personagem só mestre ou adm muda.
alter table public.entries add column form_images text[] check (form_images is null or cardinality(form_images) <= 8);
grant insert (form_images), update (form_images) on public.entries to authenticated;

create function private.entry_forms() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from unnest(new.form_images) p where p is not null and p not like new.rpg_id::text || '/%') then
    raise exception 'Imagem de outro mundo.' using errcode = 'check_violation';
  end if;
  if new.kind = 'personagens' and auth.uid() is not null and not private.is_manager(new.rpg_id)
     and coalesce(new.sheet->>'num_formas', '') is distinct from coalesce(case when tg_op = 'UPDATE' then old.sheet->>'num_formas' end, '') then
    raise exception 'Só o mestre ou adm muda o número de formas do personagem.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
revoke execute on function private.entry_forms() from public, anon, authenticated;
create trigger entry_forms before insert or update on public.entries for each row execute function private.entry_forms();

alter policy "imagens ver" on storage.objects using (bucket_id = 'imagens' and private.is_member(private.folder_rpg(name))
  and (owner_id = (select auth.uid())::text or private.sees_hidden(private.folder_rpg(name))
    or exists (select 1 from public.entries e where e.image_path = objects.name or e.alt_image_path = objects.name or e.map_path = objects.name or objects.name = any (e.form_images))
    or exists (select 1 from public.abilities a where a.image_path = objects.name)));
