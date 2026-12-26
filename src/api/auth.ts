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
 * Вход через Telegram WebApp.
 * 1. Клиент отправляет initData в Edge Function «auth».
 * 2. Edge Function валидирует подпись Telegram, делает upsert в public.users,
 *    создаёт/находит пользователя в Supabase Auth, возвращает { email, password, user }.
 * 3. Клиент вызывает supabase.auth.signInWithPassword(...) — auth.uid() заработает для RLS.
 */
const AUTH_FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/auth`;

export async function signInWithTelegram(initData: string): Promise<AuthResult> {
  logger.info('Auth API: signInWithTelegram started', {
    url: AUTH_FUNCTION_URL,
    hasInitData: Boolean(initData),
    initDataLength: initData?.length ?? 0,
  });

  if (!supabase) {
    const err = new Error(
      'Supabase не настроен: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env',
    );
    logger.error('Auth API: supabase not configured', err.stack);
    throw err;
  }

  if (!initData) {
    const err = new Error('Auth API: initData отсутствует');
    logger.error('Auth API: empty initData', err.stack);
    throw err;
  }

  let response: Response;
  try {
    response = await fetch(AUTH_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ initData }),
    });
  } catch (err) {
    logger.error(
      'Auth API: fetch failed (network/CORS). Проверьте, что Edge Function «auth» задеплоена и URL доступен',
      err instanceof Error ? `${err.message}\n${err.stack}` : String(err),
    );
    throw new Error(
      `Не удалось подключиться к серверу авторизации (${AUTH_FUNCTION_URL}). ` +
        `Проверьте сеть и доступность Edge Function. Детали: ${
          err instanceof Error ? err.message : String(err)
        }`,
      { cause: err },
    );
  }

  logger.log('Auth API: response received', {
    status: response.status,
    ok: response.ok,
    statusText: response.statusText,
  });

  if (!response.ok) {
    const errorBody = await response.text();
    logger.error('Auth API: request failed', {
      status: response.status,
      body: errorBody.slice(0, 500),
    });
    throw new Error(`Auth failed: ${response.status} ${errorBody}`);
  }

  const data: AuthResult = await response.json();
  logger.info('Auth API: initData validated, signing into Supabase', {
    userId: data.user?.id,
    telegramId: data.user?.telegram_id,
    role: data.user?.role,
  });

  // Устанавливаем сессию Supabase, чтобы auth.uid() работал в RLS
  const { error } = await supabase.auth.signInWithPassword({
    email: data.email,
    password: data.password,
  });

  if (error) {
    logger.error('Auth API: supabase signInWithPassword failed', {
      message: error.message,
      status: error.status,
    });
    throw error;
  }

  logger.info('Auth API: signIn completed successfully', {
    userId: data.user?.id,
    displayName: data.user?.display_name,
  });

  return data;
}
