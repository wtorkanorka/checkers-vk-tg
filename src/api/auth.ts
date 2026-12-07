import { supabase } from './supabaseClient';
import { logger } from '../utils/logger';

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
  logger.log('Auth API: signInWithTelegram called');

  if (!supabase) {
    const err = new Error(
      'Supabase не настроен: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env',
    );
    logger.error('Auth API: supabase not configured', err.stack);
    throw err;
  }

  // 1. Если сессия уже активна — не логинимся повторно
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session) {
    logger.log('Auth API: existing session found, skipping signIn');
    const profile = sessionData.session.user.user_metadata as any;
    return {
      email: sessionData.session.user.email ?? '',
      password: '',
      user: {
        id: sessionData.session.user.id,
        telegram_id: profile?.telegram_id ?? 0,
        display_name: profile?.display_name ?? 'Игрок',
        role: profile?.role ?? 'student',
      },
    };
  }

  // 2. Вызываем Edge Function auth для валидации initData и получения временных учётных данных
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
    const err = new Error(`Auth failed: ${response.status} ${errorBody}`);
    logger.error('Auth API: signIn failed', err.stack);
    throw err;
  }

  const data: AuthResult = await response.json();
  logger.log('Auth API: signIn succeeded', { userId: data.user.id, role: data.user.role });

  // 3. Если Edge Function вернула пароль — входим через signInWithPassword
  if (data.password) {
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error) {
      logger.error('Auth API: signInWithPassword failed', error.stack);
      throw error;
    }
  }

  return data;
}
