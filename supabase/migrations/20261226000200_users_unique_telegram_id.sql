-- ============================================
-- Fix: ON CONFLICT (telegram_id) в Edge Function auth требует
-- уникальное ограничение на public.users.telegram_id.
-- ============================================

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.users'::regclass
      and conname = 'users_telegram_id_key'
  ) then
    alter table public.users
      add constraint users_telegram_id_key unique (telegram_id);
  end if;
end $$;
