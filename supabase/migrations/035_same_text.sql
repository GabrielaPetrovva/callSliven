-- 035_same_text.sql
-- Същият текст като друг сигнал от акаунта (MVP SUB-16, раздел 7.4): такъв сигнал отива за преглед.
--
-- Edge Function „submit-report“ вика report_same_text() преди да създаде сигнала и добавя причината „same_text“.
-- Сигналът не се отказва: човек може честно да подаде едно и също за две места (напр. „Не свети лампата“),
-- затова решава администраторът.
--
-- Какво се сравнява: описанието, без разлика в главни и малки букви, интервали и препинателни знаци.
-- Цифрите остават, за да не се смятат за еднакви „пред блок 12“ и „пред блок 14“.
-- С кои сигнали: от последните 90 дни, на същия човек (акаунтите с един и същ имейл с +таг са един човек,
-- както при лимитите в create_report). Оттеглените не се броят: често човек оттегля и подава пак, за да поправи мястото.

-- „Дупка на  ул. Раковски!“ → „дупканаулраковски“
create function public.text_key(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(lower(normalize(coalesce(p_text, ''), NFC)), '[[:space:][:punct:]„“”«»‘’–—…№]+', '', 'g');
$$;

create function public.report_same_text(p_user_id uuid, p_description text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select p.id, p.email_normalized from public.profiles p where p.id = p_user_id),
       k  as (select public.text_key(p_description) as v)
  select exists (
    select 1
    from public.report_private rp
    join public.reports r on r.id = rp.report_id
    cross join k
    where rp.user_id in (
            select p.id from public.profiles p, me
            where p.id = me.id or (me.email_normalized is not null and p.email_normalized = me.email_normalized)
          )
      and rp.created_at > now() - interval '90 days'
      and r.status <> 'withdrawn'
      and char_length(k.v) >= 10                       -- само препинателни знаци или почти нищо: няма какво да се сравни
      and public.text_key(rp.original_description) = k.v
  );
$$;

revoke execute on function public.text_key(text) from public, anon, authenticated;
revoke execute on function public.report_same_text(uuid, text) from public, anon, authenticated;
grant execute on function public.text_key(text) to service_role;
grant execute on function public.report_same_text(uuid, text) to service_role;

-- Проверка на правилото за сравняване
do $$
begin
  if public.text_key('Дупка на  ул. „Раковски“ – пред бл. 12!') <> public.text_key(E'дупка на ул Раковски\nпред бл.12') then
    raise exception 'text_key: еднакъв текст с други знаци не се разпознава';
  end if;
  if public.text_key('Дупка пред блок 12') = public.text_key('Дупка пред блок 14')
     or public.text_key('Дупка на улицата') = public.text_key('Лампа на улицата') then
    raise exception 'text_key: различни текстове излизат еднакви';
  end if;
end $$;
