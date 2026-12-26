import * as React from 'react';
import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../api/supabaseClient';
import { signInWithTelegram } from '../api/auth';
import { getErrorMessage } from '../utils/errorMessage';
import { webApp } from '../telegram/webApp';

export type AppUser = {
  id: string;
  telegram_id: number;
  display_name: string;
  role: 'student' | 'teacher';
};

type AuthContextType = {
  user: AppUser | null;
  isLoading: boolean;
  isLoggingIn: boolean;
  signIn: (initData: string) => Promise<void>;
  signOut: () => Promise<void>;
  isTeacher: boolean;
  authError: string | null;
};

type ProfileMetadata = {
  telegram_id?: number;
  display_name?: string;
  role?: 'student' | 'teacher';
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  // Если Supabase не настроен, загрузка не нужна вовсе.
  const [isLoading, setIsLoading] = useState(() => Boolean(supabase));
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const signIn = useCallback(async (initData: string) => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await signInWithTelegram(initData);
      setUser({
        id: result.user.id,
        telegram_id: result.user.telegram_id,
        display_name: result.user.display_name,
        role: result.user.role as 'student' | 'teacher',
      });
    } catch (err) {
      console.error('[Auth] signIn failed:', err);
      setAuthError(getErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;

    // Проверяем существующую сессию при монтировании
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        const profile = (data.session.user.user_metadata ?? {}) as ProfileMetadata;
        setUser({
          id: data.session.user.id,
          telegram_id: profile.telegram_id ?? 0,
          display_name: profile.display_name ?? 'Игрок',
          role: profile.role ?? 'student',
        });
        setIsLoading(false);
        return;
      }

      setIsLoading(false);

      // Сессии нет — автоматически входим через Telegram initData.
      // Повторные попытки — только через кнопку «Повторить вход» (после authError).
      const initData = webApp.getInitData();
      if (initData) {
        void signIn(initData);
      }
    });

    // Слушаем изменения сессии
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const profile = (session.user.user_metadata ?? {}) as ProfileMetadata;
        setUser({
          id: session.user.id,
          telegram_id: profile.telegram_id ?? 0,
          display_name: profile.display_name ?? 'Игрок',
          role: profile.role ?? 'student',
        });
      } else {
        setUser(null);
      }
    });
    return () => sub?.subscription.unsubscribe();
  }, [signIn]);

  const signOut = useCallback(async () => {
    if (!supabase) {
      setUser(null);
      return;
    }
    try {
      await supabase.auth.signOut();
      setUser(null);
    } catch (err) {
      console.error('[Auth] signOut failed:', err);
    }
  }, []);

  const isTeacher = user?.role === 'teacher';

  const value = useMemo<AuthContextType>(
    () => ({ user, isLoading, isLoggingIn, signIn, signOut, isTeacher, authError }),
    [user, isLoading, isLoggingIn, signIn, signOut, isTeacher, authError],
  );

  return React.createElement(
    AuthContext.Provider,
    { value },
    children,
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
