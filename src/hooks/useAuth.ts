import * as React from 'react';
import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../api/supabaseClient';
import { signInWithTelegram } from '../api/auth';

export type AppUser = {
  id: string;
  telegram_id: number;
  display_name: string;
  role: 'student' | 'teacher';
};

type AuthContextType = {
  user: AppUser | null;
  isLoading: boolean;
  signIn: (initData: string) => Promise<void>;
  signOut: () => Promise<void>;
  isTeacher: boolean;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    // Проверяем существующую сессию при монтировании
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        const profile = data.session.user.user_metadata as any;
        setUser({
          id: data.session.user.id,
          telegram_id: profile?.telegram_id ?? 0,
          display_name: profile?.display_name ?? 'Игрок',
          role: profile?.role ?? 'student',
        });
      }
      setIsLoading(false);
    });

    // Слушаем изменения сессии
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const profile = session.user.user_metadata as any;
        setUser({
          id: session.user.id,
          telegram_id: profile?.telegram_id ?? 0,
          display_name: profile?.display_name ?? 'Игрок',
          role: profile?.role ?? 'student',
        });
      } else {
        setUser(null);
      }
    });
    return () => sub?.subscription.unsubscribe();
  }, []);

  const signIn = async (initData: string) => {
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
    }
  };

  const signOut = async () => {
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
  };

  const isTeacher = user?.role === 'teacher';

  const value = { user, isLoading, signIn, signOut, isTeacher };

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
