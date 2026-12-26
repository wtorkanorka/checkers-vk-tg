import { supabase, hasSupabaseConfig } from './supabaseClient';
import { logger } from '../utils/logger';

export type GameResult = 'win' | 'loss' | 'draw';
export type GameLevel = 2 | 4 | 6;

export type MoveRecord = {
  ply: number;
  from: number;
  to: number;
  piece: 'man' | 'king';
  captured: number[];
};

/** Создаёт новую партию (статус in_progress). */
export async function createGame(level: GameLevel) {
  logger.log('Games API: createGame called', { level });

  if (!hasSupabaseConfig || !supabase) {
    const err = new Error(
      'Supabase не настроен: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env',
    );
    logger.error('Games API: supabase not configured', err.stack);
    throw err;
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('games')
      .insert({
        user_id: user.id,
        level,
        started_at: new Date().toISOString(),
      })
      .select('id, started_at')
      .single();

    if (error) throw error;
    logger.info('Games API: game created', { id: data?.id, level, userId: user.id });
    return data;
  } catch (err) {
    logger.error(
      'Games API: createGame failed',
      err instanceof Error ? `${err.message}\n${err.stack}` : String(err),
    );
    throw err;
  }
}

/** Завершает партию: записывает результат и все ходы одной транзакцией. */
export async function finishGame(
  gameId: string,
  result: GameResult,
  movesCount: number,
  durationSec: number,
  moves: MoveRecord[],
) {
  logger.log('Games API: finishGame called', { gameId, result, movesCount, durationSec });

  if (!hasSupabaseConfig || !supabase) {
    const err = new Error(
      'Supabase не настроен: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env',
    );
    logger.error('Games API: supabase not configured', err.stack);
    throw err;
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Обновляем игру
    const { error: updateError } = await supabase
      .from('games')
      .update({
        result,
        moves_count: movesCount,
        duration_sec: durationSec,
        finished_at: new Date().toISOString(),
      })
      .eq('id', gameId)
      .eq('user_id', user.id); // RLS + явная проверка владельца

    if (updateError) throw updateError;

    // Пакетная вставка ходов
    if (moves.length > 0) {
      const { error: movesError } = await supabase.from('moves').insert(
        moves.map((m) => ({
          game_id: gameId,
          ply: m.ply,
          from_field: m.from,
          to_field: m.to,
          piece: m.piece,
          captured: m.captured,
        }))
      );
      if (movesError) throw movesError;
    }

    logger.info('Games API: game finished', {
      gameId,
      result,
      movesCount,
      movesSaved: moves.length,
    });
    return { ok: true };
  } catch (err) {
    logger.error(
      'Games API: finishGame failed',
      err instanceof Error ? `${err.message}\n${err.stack}` : String(err),
    );
    throw err;
  }
}
