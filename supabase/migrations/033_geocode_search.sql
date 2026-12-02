-- 033_geocode_search.sql
-- Търсене по адрес във формата за сигнал (MVP SUB-3, SUB-4). Самото търсене прави Edge Function „geocode-search“:
-- ключът за Geoapify остава на сървъра, а тук са лимитът и двете неща, които знае само базата:
-- кои населени места има в общината (030) и дали точката е в границата на общината (010).
--
--   geocode_allow(user)           лимит: 30 търсения в минута и 200 на час на човек, 2500 за денонощие за всички
--                                 (безплатният план на Geoapify е 3000 заявки на ден, част от тях са за submit-report)
--   geocode_places(текст, брой)   населени места, чието име започва с текста („Кер“ → Кермен)
--   geocode_inside(lat[], lng[])  за всяка точка: в общината ли е (резултатите извън нея не се показват)
--
-- Какво се пази: само кой потребител и кога е търсил, без самия текст. Записите се трият след 24 часа.
-- Всичко е само за service_role (Edge Function); сайтът не вика тези функции директно.

create table public.geocode_requests (
  id         bigint generated always as identity primary key,
  user_id    uuid not null,                          -- без връзка към auth.users: изтрит профил не спира триенето
  created_at timestamptz not null default now()
);
create index geocode_requests_user_idx on public.geocode_requests (user_id, created_at);
create index geocode_requests_time_idx on public.geocode_requests (created_at);
comment on table public.geocode_requests is
  'Кой и кога е търсил адрес във формата (лимит за geocode-search). Без текста на търсенето. Пази се 24 часа.';

alter table public.geocode_requests enable row level security;
revoke all on public.geocode_requests from public, anon, authenticated;

-- 'ok', 'user_limit' или 'daily_limit'. При 'ok' търсенето се записва.
create function public.geocode_allow(
  p_user_id    uuid,
  p_per_minute integer default 30,
  p_per_hour   integer default 200,
  p_per_day    integer default 2500
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  n_min integer;
  n_hour integer;
  n_day integer;
begin
  if p_user_id is null then return 'user_limit'; end if;
  delete from public.geocode_requests where created_at < now() - interval '1 day';

  select count(*) filter (where created_at > now() - interval '1 minute'),
         count(*)
    into n_min, n_hour
    from public.geocode_requests
   where user_id = p_user_id and created_at > now() - interval '1 hour';
  if n_min >= p_per_minute or n_hour >= p_per_hour then return 'user_limit'; end if;

  select count(*) into n_day from public.geocode_requests;
  if n_day >= p_per_day then return 'daily_limit'; end if;

  insert into public.geocode_requests (user_id) values (p_user_id);
  return 'ok';
end;
$$;

-- Населени места, чието име (или дума в него) започва с текста. Градът и Кермен са първи.
create function public.geocode_places(p_query text, p_limit integer default 3)
returns table (out_name text, out_kind text, out_lat double precision, out_lng double precision)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (select lower(trim(p_query)) as t)
  select s.name, s.kind, extensions.st_y(s.point), extensions.st_x(s.point)
  from public.settlements s, q
  where char_length(q.t) >= 2
    and (lower(s.name) like replace(replace(q.t, '%', ''), '_', '') || '%'
         or lower(s.name) like '% ' || replace(replace(q.t, '%', ''), '_', '') || '%')
  order by case s.kind when 'city' then 0 when 'town' then 1 when 'village' then 2 else 3 end, s.name
  limit greatest(1, least(coalesce(p_limit, 3), 10));
$$;

-- За всяка точка (по реда на масивите): в активната граница на общината ли е
create function public.geocode_inside(p_lats double precision[], p_lngs double precision[])
returns boolean[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(
           exists (
             select 1 from public.boundaries b
             where b.is_active
               and extensions.st_intersects(b.geom, extensions.st_setsrid(extensions.st_makepoint(p.lng, p.lat), 4326))
           )
           order by p.i), '{}')
  from unnest(p_lats, p_lngs) with ordinality as p(lat, lng, i);
$$;

revoke execute on function public.geocode_allow(uuid, integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.geocode_places(text, integer) from public, anon, authenticated;
revoke execute on function public.geocode_inside(double precision[], double precision[]) from public, anon, authenticated;
grant execute on function public.geocode_allow(uuid, integer, integer, integer) to service_role;
grant execute on function public.geocode_places(text, integer) to service_role;
grant execute on function public.geocode_inside(double precision[], double precision[]) to service_role;
