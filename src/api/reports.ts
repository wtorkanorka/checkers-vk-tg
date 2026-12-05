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

async function callReportFunction(body: { type: string; from?: string; to?: string }): Promise<Response> {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/report`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify(body),
    },
  );
  return response;
}

/** Рейтинг группы: имя + число побед (доступно всем авторизованным). */
export async function getGroupRating(): Promise<RatingRow[]> {
  const response = await callReportFunction({ type: 'rating' });
  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Rating failed: ${response.status} ${errorBody}`);
  }
  return response.json();
}

/** Отчёт по группе с фильтром по периоду (только teacher). */
export async function getGroupReport(period: ReportPeriod): Promise<GroupRow[]> {
  const response = await callReportFunction({ type: 'report', from: period.from, to: period.to });
  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Report failed: ${response.status} ${errorBody}`);
  }
  return response.json();
}

/** CSV отчёта (только teacher). Возвращает текст CSV. */
export async function downloadCsv(period: ReportPeriod): Promise<string> {
  const response = await callReportFunction({ type: 'csv', from: period.from, to: period.to });
  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`CSV failed: ${response.status} ${errorBody}`);
  }
  return response.text();
}

