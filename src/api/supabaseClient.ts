import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { logger } from '../utils/logger';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  logger.warn(
    'Supabase env vars are missing. App will run without database connection. ' +
      'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env',
  );
}

// Создаём клиент даже без env, чтобы приложение не упало при импорте.
// Все реальные запросы к БД упадют с сетевой ошибкой, которую мы перехватим в панель логов.
export const supabase: SupabaseClient = createClient(
  supabaseUrl ?? '',
  supabaseAnonKey ?? '',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);

export default supabase;
