import { useState, useEffect, useMemo } from 'react';
import { supabase, hasSupabaseConfig } from '../api/supabaseClient';
import { logger } from '../utils/logger';
import { getErrorMessage } from '../utils/errorMessage';

export type Stats = {
  totalGames: number;
  wins: number;
  winRate: number;
  avgDuration: number;
  weeklyActivity: { date: string; count: number }[];
};

export function useStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchStats() {
      try {
        logger.log('Stats: fetching stats');

        if (!hasSupabaseConfig || !supabase) {
          logger.warn('Stats: supabase not configured');
          setLoading(false);
          return;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          logger.warn('Stats: user is not authenticated');
          setLoading(false);
          return;
        }
        logger.log('Stats: loading games for user', { userId: user.id });

        const { data, error } = await supabase
          .from('games')
          .select('result, duration_sec, finished_at')
          .eq('user_id', user.id)
          .not('finished_at', 'is', null);

        if (error) throw error;
        logger.log('Stats: games loaded', { count: data?.length ?? 0 });

        const games = data || [];
        const wins = games.filter((g) => g.result === 'win').length;
        const totalGames = games.length;
        const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;
        const avgDuration =
          totalGames > 0
            ? Math.round(
                games.reduce((sum, g) => sum + (g.duration_sec || 0), 0) /
                  totalGames,
              )
            : 0;

        // Активность по неделям (последние 6 недель)
        const now = new Date();
        const weeklyActivity: { date: string; count: number }[] = [];
        for (let i = 5; i >= 0; i--) {
          const start = new Date(now);
          start.setDate(now.getDate() - now.getDay() - i * 7);
          start.setHours(0, 0, 0, 0);
          const end = new Date(start);
          end.setDate(start.getDate() + 7);

          const count = games.filter((g) => {
            const d = new Date(g.finished_at!);
            return d >= start && d < end;
          }).length;

          weeklyActivity.push({
            date: start.toISOString().split('T')[0],
            count,
          });
        }

        if (!cancelled) {
          setStats({
            totalGames,
            wins,
            winRate,
            avgDuration,
            weeklyActivity,
          });
          logger.info('Stats: stats ready', { totalGames, wins, winRate, avgDuration });
        }
      } catch (err) {
        logger.error(
          'Stats: fetch failed',
          err instanceof Error ? `${err.message}\n${err.stack}` : getErrorMessage(err),
        );
        if (!cancelled) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchStats();
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(() => ({ stats, loading, error }), [stats, loading, error]);
}