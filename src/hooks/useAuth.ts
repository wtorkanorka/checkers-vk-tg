import * as React from 'react';
import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../api/supabaseClient';
import { signInWithTelegram } from '../api/auth';
import { logger } from '../utils/logger';

export type AppUser = {
  id: string;
  telegram_id: number;
  display_name: string;
  role: "student" | "teacher";
};

type AuthContextType = {
  user: AppUser | null;
  isLoading: boolean;
  signIn: (initData: string) => Promise<void>;
  signOut: () => Promise<void>;
  isTeacher: boolean;
  authError: string | null;
};

const AuthContext = createContext<AuthContextType | null>(undefined as any);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    logger.log('Auth: mounting, checking existing session');

    if (!supabase) {
      logger.warn('Auth: supabase not configured, skipping session check');
      setIsLoading(false);
      return;
    }

    // Проверяем Existing сессию при монтировании
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        const profile = data.session.user.user_metadata as any;
        setUser({
          id: data.session.user.id,
          telegram_id: profile?.telegram_id ?? 0,
          display_name: profile?.display_name ?? "Игрок",
          role: profile?.role ?? "student",
        });
        logger.log('Auth: existing session restored', { userId: data.session.user.id });
      } else {
        logger.log('Auth: no existing session');
      }
      setIsLoading(false);
    }).catch((err) => {
      logger.error('Auth: getSession failed', err instanceof Error ? err.stack : String(err));
      setIsLoading(false);
    });

    // Слушаем изменения сессии
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // 'event' is required by the callback type but not used here
      void event;
      if (session?.user) {
        const profile = session.user.user_metadata as any;
        setUser({
          id: session.user.id,
          telegram_id: profile?.telegram_id ?? 0,
          display_name: profile?.display_name ?? "Игрок",
          role: profile?.role ?? "student",
        });
        logger.log('Auth: session changed', { event, userId: session.user.id });
      } else {
        setUser(null);
        logger.log('Auth: session cleared');
      }
    });
    return () => sub?.subscription.unsubscribe();
  }, []);

  const signIn = async (initData: string) => {
    logger.log('Auth: signIn initiated');
    setAuthError(null);
    try {
      const result = await signInWithTelegram(initData);
      setUser({
        id: result.user.id,
        telegram_id: result.user.telegram_id,
        display_name: result.user.display_name,
        role: (result.user.role === "teacher" ? "teacher" : "student") as
          "student" | "teacher",
      });
      logger.log('Auth: signIn success', { userId: result.user.id, role: result.user.role });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error('Auth: signIn failed', err instanceof Error ? err.stack : String(err));
      setAuthError(msg);
    }
  };

  const signOut = async () => {
    logger.log('Auth: signOut initiated');
    if (!supabase) {
      logger.warn('Auth: signOut skipped — supabase not configured');
      setUser(null);
      return;
    }
    try {
      await supabase.auth.signOut();
      setUser(null);
      logger.log('Auth: signOut success');
    } catch (err) {
      logger.error('Auth: signOut failed', err instanceof Error ? err.stack : String(err));
      throw err;
    }
  };

  const isTeacher = user?.role === "teacher";

  return React.createElement(
    AuthContext.Provider,
    { value: { user, isLoading, signIn, signOut, isTeacher, authError } },
    children,
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
