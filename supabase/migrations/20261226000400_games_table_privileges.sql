-- ============================================
-- Fix: на public.games отсутствовали GRANT для ролей API
-- (у moves/users права были, у games — нет).
-- Без SELECT/INSERT/UPDATE клиент получал "permission denied for table games":
-- статистика не читалась, createGame/finishGame не сохраняли партии.
-- ============================================

grant all privileges on table public.games to anon, authenticated, service_role;
