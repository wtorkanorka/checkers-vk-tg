import { supabase } from './supabaseClient';
import { logger } from '../utils/logger';

export type GroupRow = {
  display_name: string;
  games_count: number;
  wins: number;
  win_rate: number;
  last_activity?: string | null;
};

export type RatingRow = {
  display_name: string;
  wins: number;
};

export type ReportPeriod = {
  from: string; // ISO date
  to: string;   // ISO date
};

const REPORT_FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/report`;

async function callReportFunction(body: { type: string; from?: string; to?: string }): Promise<Response> {
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  // Edge Function проверяет JWT пользователя (getUser) и роль, поэтому берём
  // access_token текущей сессии; anon key — только фолбэк.
  let accessToken = anonKey;
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        accessToken = data.session.access_token;
      }
    } catch (err) {
      logger.warn(
        'Reports API: failed to read Supabase session, using anon key',
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  logger.info('Reports API: request', {
    url: REPORT_FUNCTION_URL,
    type: body.type,
    from: body.from,
    to: body.to,
    hasUserSession: accessToken !== anonKey,
  });

  let response: Response;
  try {
    response = await fetch(REPORT_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: anonKey,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    logger.error(
      'Reports API: fetch failed (network/CORS). Проверьте, что Edge Function «report» задеплоена и URL доступен',
      err instanceof Error ? `${err.message}\n${err.stack}` : String(err),
    );
    throw new Error(
      `Не удалось подключиться к серверу отчётов (${REPORT_FUNCTION_URL}). ` +
        `Проверьте сеть и доступность Edge Function. Детали: ${
          err instanceof Error ? err.message : String(err)
        }`,
      { cause: err },
    );
  }

  logger.log('Reports API: response received', {
    type: body.type,
    status: response.status,
    ok: response.ok,
    statusText: response.statusText,
  });

  return response;
}

/** Рейтинг группы: имя + число побед (доступно всем авторизованным). */
export async function getGroupRating(): Promise<RatingRow[]> {
  const response = await callReportFunction({ type: 'rating' });
  if (!response.ok) {
    const errorBody = await response.text();
    logger.error('Reports API: getGroupRating failed', {
      status: response.status,
      body: errorBody.slice(0, 500),
    });
    throw new Error(`Rating failed: ${response.status} ${errorBody}`);
  }
  const data: RatingRow[] = await response.json();
  logger.info('Reports API: getGroupRating succeeded', {
    rows: Array.isArray(data) ? data.length : 0,
  });
  return data;
}

/** Отчёт по группе с фильтром по периоду (только teacher). */
export async function getGroupReport(period: ReportPeriod): Promise<GroupRow[]> {
  const response = await callReportFunction({ type: 'report', from: period.from, to: period.to });
  if (!response.ok) {
    const errorBody = await response.text();
    logger.error('Reports API: getGroupReport failed', {
      status: response.status,
      body: errorBody.slice(0, 500),
    });
    throw new Error(`Report failed: ${response.status} ${errorBody}`);
  }
  const data: GroupRow[] = await response.json();
  logger.info('Reports API: getGroupReport succeeded', {
    rows: Array.isArray(data) ? data.length : 0,
  });
  return data;
}

export type CsvLink = {
  url: string;
  file_name: string;
};

/**
 * CSV отчёта (только teacher): возвращает HTTPS-ссылку на файл.
 * Нужна, чтобы работал нативный Telegram WebApp.downloadFile (он поддерживает только https-URL).
 */
export async function getReportCsvLink(period: ReportPeriod): Promise<CsvLink> {
  const response = await callReportFunction({
    type: 'csv-link',
    from: period.from,
    to: period.to,
  });
  if (!response.ok) {
    const errorBody = await response.text();
    logger.error('Reports API: getReportCsvLink failed', {
      status: response.status,
      body: errorBody.slice(0, 500),
    });
    throw new Error(`CSV failed: ${response.status} ${errorBody}`);
  }
  const data: CsvLink = await response.json();
  logger.info('Reports API: getReportCsvLink succeeded', {
    url: data.url,
    file_name: data.file_name,
  });
  return data;
}

