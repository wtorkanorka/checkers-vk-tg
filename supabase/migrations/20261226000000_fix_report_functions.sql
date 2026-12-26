-- ============================================
-- Fix: count(*) возвращает bigint, а функции отчётов объявляют int
-- (ошибка 42804 "Returned type bigint does not match expected type integer")
-- ============================================

create or replace function public.get_group_rating()
returns table (display_name text, wins int)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    select u.display_name,
           (count(g.id) filter (where g.result = 'win'))::int as wins
    from public.users u
    left join public.games g on g.user_id = u.id and g.result = 'win'
    group by u.id, u.display_name
    order by wins desc, u.display_name;
end;
$$;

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
           count(g.id)::int as games_count,
           (count(g.id) filter (where g.result = 'win'))::int as wins,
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

grant execute on function public.get_group_rating() to authenticated;
grant execute on function public.get_group_report(timestamptz, timestamptz) to authenticated;
