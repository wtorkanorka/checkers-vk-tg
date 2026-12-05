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
 * Отправляет initData в Edge Function «auth».
 * Edge Function валидирует подпись Telegram, делает upsert в users
 * и создаёт учётную запись Supabase Auth (email + пароль).
 * Клиент получает email/password и сам вызывает signInWithPassword,
 * чтобы установить сессию (и auth.uid() заработал для RLS).
 */
export async function signInWithTelegram(initData: string): Promise<AuthResult> {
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
