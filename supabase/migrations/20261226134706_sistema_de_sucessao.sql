alter table public.entries add column succession text check (succession in ('realeza','patriarcado','matriarcado'));
grant insert (succession), update (succession) on public.entries to authenticated;
