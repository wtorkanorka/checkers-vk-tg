import { supabase } from './supabaseClient';

export type TelegramUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
};

export type AuthResult = {
  email: string;
  password: string;
  user: {
    id: string;
    telegram_id: number;
    display_name: string;
    role: string;
  };
};

/**
 * Вход через Telegram WebApp.
 * 1. Клиент отправляет initData в Edge Function «auth».
 * 2. Edge Function валидирует подпись Telegram, делает upsert в public.users,
 *    создаёт/находит пользователя в Supabase Auth, возвращает { email, password, user }.
 * 3. Клиент вызывает supabase.auth.signInWithPassword(...) — auth.uid() заработает для RLS.
 */
export async function signInWithTelegram(initData: string): Promise<AuthResult> {
  if (!supabase) {
    throw new Error('Supabase не настроен: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env');
  }

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/auth`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ initData }),
    },
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Auth failed: ${response.status} ${errorBody}`);
  }

  const data: AuthResult = await response.json();

  // Устанавливаем сессию Supabase, чтобы auth.uid() работал в RLS
  const { error } = await supabase.auth.signInWithPassword({
    email: data.email,
    password: data.password,
  });

  if (error) throw error;

  return data;
}
