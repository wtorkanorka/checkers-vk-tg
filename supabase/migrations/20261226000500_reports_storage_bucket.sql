-- ============================================
-- Приватный bucket для CSV-отчётов.
-- Файлы загружает edge-функция report (service role) и выдаёт подписанную HTTPS-ссылку
-- (Telegram WebApp.downloadFile поддерживает только https-URL).
-- ============================================

insert into storage.buckets (id, name, public)
values ('reports', 'reports', false)
on conflict (id) do nothing;
