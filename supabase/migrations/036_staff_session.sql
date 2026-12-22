-- 036_staff_session.sql
-- Служебната сесия важи 8 часа от въвеждането на кода от телефона (MVP ADM-1).
--
-- Supabase записва в токена (полето „amr“) кога е въведен кодът от приложението и пази този час и след подновяване
-- на токена. Затова базата може сама да спре админ достъпа 8 часа по-късно, без да зависи от страницата.
-- Настройката „Time-box user sessions“ в Supabase не се ползва: има я само в Pro и важи за всички,
-- т.е. и гражданите щяха да излизат на всеки 8 часа. Тук гражданите не се засягат.
--
-- Всички таблици и функции за служители вече минават през is_staff() и is_super_admin(), затова се сменят само те.

-- Колко секунди остават на служебната сесия; 0 = изтекла или в нея изобщо не е въвеждан код от телефона.
-- Панелът я чете, за да предупреди навреме.
create function public.staff_session_left()
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(greatest(0, floor(max((m ->> 'timestamp')::numeric) + 8 * 3600 - extract(epoch from now()))), 0)::integer
  from jsonb_array_elements(
         case when jsonb_typeof((select auth.jwt()) -> 'amr') = 'array' then (select auth.jwt()) -> 'amr' else '[]'::jsonb end
       ) m
  where m ->> 'method' = 'totp';
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.profiles p
           where p.id = (select auth.uid())
             and p.active
             and p.role in ('admin', 'super_admin')
         )
     and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and public.staff_session_left() > 0;
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.profiles p
           where p.id = (select auth.uid())
             and p.active
             and p.role = 'super_admin'
         )
     and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and public.staff_session_left() > 0;
$$;

revoke execute on function public.staff_session_left() from public, anon;
grant  execute on function public.staff_session_left() to authenticated;
-- create or replace пази правата от 006; пак ги записваме изрично, за да е ясно кой може да ги вика
revoke execute on function public.is_staff()       from public, anon;
revoke execute on function public.is_super_admin() from public, anon;
grant  execute on function public.is_staff()       to authenticated;
grant  execute on function public.is_super_admin() to authenticated;

-- Проверка: никоя друга функция или политика не пуска служители само по „aal2“, без да гледа часа.
do $$
declare
  other text;
begin
  select string_agg(x, ', ') into other from (
    select 'функция ' || p.proname as x
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosrc like '%aal2%' and p.proname not in ('is_staff', 'is_super_admin')
    union all
    select 'политика ' || policyname || ' (' || schemaname || '.' || tablename || ')'
      from pg_policies
     where schemaname in ('public', 'storage') and coalesce(qual, '') || coalesce(with_check, '') like '%aal2%'
  ) t;
  if other is not null then
    raise exception 'Миграцията не е приложена. Тези места проверяват втория фактор отделно: %', other;
  end if;
end $$;
