-- 033_public_stats.sql
-- Статистика за началната страница (картата): колко публични сигнала има, колко от тях са решени
-- и средно за колко дни се решават. Следва същите филтри като картата: категория и период.
--
-- Броят се само публичните сигнали от v_public_reports (без дубликатите), така че числата съвпадат с точките
-- на картата и със списъка в reports.html. Нищо лично не излиза: функцията връща само три числа.
--
-- out_total     — публични сигнали (без дубликатите)
-- out_resolved  — от тях със статус „Решен“
-- out_avg_days  — средно дни от подаването до първото събитие „Решен“ (само решените; null, ако няма такива)

create function public.public_stats(
  p_category_id integer default null,
  p_from        date    default null
)
returns table (
  out_total    bigint,
  out_resolved bigint,
  out_avg_days numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  with v as (
    select v.id, v.status, v.created_at
    from public.v_public_reports v
    where v.duplicate_of is null
      and (p_category_id is null or v.category_id = p_category_id)
      and (p_from is null or v.created_at >= (p_from::timestamp at time zone 'Europe/Sofia'))
  ),
  r as (
    select v.created_at,
           (select min(e.created_at) from public.report_events e
             where e.report_id = v.id and e.status = 'resolved') as resolved_at
    from v
    where v.status = 'resolved'
  )
  select (select count(*) from v),
         (select count(*) from r),
         (select round((avg(extract(epoch from (r.resolved_at - r.created_at))) / 86400)::numeric, 1)
            from r where r.resolved_at is not null);
$$;

revoke execute on function public.public_stats(integer, date) from public;
grant execute on function public.public_stats(integer, date) to anon, authenticated;

-- Проверка: без филтри общият брой е същият като публичните точки без дубликатите
do $$
declare
  got bigint; want bigint;
begin
  select out_total into got from public.public_stats();
  select count(*) into want from public.v_public_reports v where v.duplicate_of is null;
  if got <> want then
    raise exception 'public_stats(): общият брой е %, очакван %', got, want;
  end if;
end $$;
