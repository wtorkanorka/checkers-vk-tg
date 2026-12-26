-- ============================================
-- Fix: клиент (finishGame) обновляет свою партию через RLS,
-- но UPDATE-политики на public.games не было — обновление
-- молча затрагивало 0 строк, и finished_at/result не сохранялись
-- (из-за чего «Моя статистика» и рейтинг всегда пустые).
-- ============================================

drop policy if exists "games_update_own" on public.games;

create policy "games_update_own" on public.games
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
