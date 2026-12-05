-- ============================================
-- Checkers Telegram Mini App — Supabase schema
-- ============================================

-- Таблица пользователей
-- id = auth.uid() (связь с Supabase Auth)
-- telegram_id — уникальный идентификатор из Telegram
-- display_name — только first_name из Telegram (минимум ПД)
-- role — student/teacher, меняется только админом в БД
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  telegram_id bigint unique not null,
  display_name text not null,
  role text not null default 'student' check (role in ('student', 'teacher')),
  created_at timestamptz not null default now()
);

-- Таблица партий
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  level smallint not null check (level in (2, 4, 6)),
  result text check (result in ('win', 'loss', 'draw')),
  moves_count int not null default 0,
  duration_sec int not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- Таблица ходов (номера полей 1–32 по ТЗ)
create table if not exists public.moves (
  id bigserial primary key,
  game_id uuid not null references public.games(id) on delete cascade,
  ply int not null,
  from_field smallint not null check (from_field between 1 and 32),
  to_field smallint not null check (to_field between 1 and 32),
  piece text not null check (piece in ('man', 'king')),
  captured smallint[] not null default '{}'
);

-- Индексы для ускорения выборок
create index if not exists idx_games_user_id on public.games(user_id);
create index if not exists idx_games_finished_at on public.games(finished_at);
create index if not exists idx_moves_game_id on public.moves(game_id);

-- ============================================
-- RLS
-- ============================================

alter table public.users enable row level security;
alter table public.games enable row level security;
alter table public.moves enable row level security;

-- users: читать и обновлять только свою строку
create policy "users_select_own" on public.users
  for select using (auth.uid() = id);

create policy "users_update_own" on public.users
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- games: вставка и выбор только своих игр
create policy "games_insert_own" on public.games
  for insert with check (auth.uid() = user_id);

create policy "games_select_own" on public.games
  for select using (auth.uid() = user_id);

-- moves: вставка и выбор только своих ходов
create policy "moves_insert_own" on public.moves
  for insert with check (
    exists (
      select 1 from public.games g
      where g.id = game_id and g.user_id = auth.uid()
    )
  );

create policy "moves_select_own" on public.moves
  for select using (
    exists (
      select 1 from public.games g
      where g.id = game_id and g.user_id = auth.uid()
    )
  );

-- ============================================
-- Запрет на изменение роли клиентом
-- ============================================

-- Триггер: role можно менять только через прямую SQL-команду админа,
-- клиент (auth.uid()) не может обновить поле role.
create or replace function public.forbid_role_change()
returns trigger as $$
begin
  if old.role is distinct from new.role then
    -- Разрешить изменение роли только если сессия админа (service_role не имеет auth.uid(),
    -- а клиент — имеет). Для простоты запрещаем любое изменение role через RLS-контекст.
    -- Админ меняет роль напрямую в БД (например, через SQL Editor Supabase),
    -- минуя этот триггер (отключая RLS или как суперпользователь).
    raise exception 'Changing role is not allowed via API';
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger trigger_forbid_role_change
  before update of role on public.users
  for each row
  execute function public.forbid_role_change();

-- ============================================
-- SQL-функции для отчётов (вызываются из Edge Function report)
-- ============================================

-- Рейтинг группы: имя + число побед (доступно всем авторизованным)
create or replace function public.get_group_rating()
returns table (display_name text, wins int)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    select u.display_name,
           count(g.id) filter (where g.result = 'win') as wins
    from public.users u
    left join public.games g on g.user_id = u.id and g.result = 'win'
    group by u.id, u.display_name
    order by wins desc, u.display_name;
end;
$$;

-- Отчёт по группе с фильтром по периоду
create or replace function public.get_group_report(p_from timestamptz, p_to timestamptz)
returns table (
  display_name text,
  games_count int,
  wins int,
  win_rate numeric,
  last_activity timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    select u.display_name,
           count(g.id) as games_count,
           count(g.id) filter (where g.result = 'win') as wins,
           case when count(g.id) = 0 then 0
                else round(100.0 * count(g.id) filter (where g.result = 'win') / count(g.id), 2)
           end as win_rate,
           max(g.finished_at) as last_activity
    from public.users u
    left join public.games g
      on g.user_id = u.id
     and g.finished_at >= p_from
     and g.finished_at <= p_to
    group by u.id, u.display_name
    order by u.display_name;
end;
$$;

-- CSV отчёт (текст, RFC 4180)
create or replace function public.get_group_report_csv(p_from timestamptz, p_to timestamptz)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  csv text;
begin
  select string_agg(row, chr(10)) into csv
  from (
    select '"' || display_name || '","' ||
           games_count || '","' ||
           wins || '","' ||
           win_rate || '","' ||
           coalesce(to_char(last_activity, 'YYYY-MM-DD HH24:MI:SS'), '') || '"' as row
    from get_group_report(p_from, p_to)
  ) t;

  csv := '"Имя","Партий","Побед","Доля побед,%","Последняя активность"' || chr(10) || coalesce(csv, '');
  return csv;
end;
$$;

grant execute on function public.get_group_rating() to authenticated;
grant execute on function public.get_group_report(timestamptz, timestamptz) to authenticated;
grant execute on function public.get_group_report_csv(timestamptz, timestamptz) to authenticated;

-- ============================================
-- Доступ для anon отозван (по умолчанию в Supabase,
-- но явно подчеркнем): не добавляем политик для anon,
-- значит все права отозваны.
