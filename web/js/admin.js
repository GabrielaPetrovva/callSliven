/* CallSliven — the admin panel. One page for all staff:
     Сигнали                       every administrator: ADM-1 access, ADM-3 list and filters, ADM-4 "needs attention",
                                   ADM-5 report detail, ADM-14 deadlines in yellow / red, and all actions
     Акаунти, Изпращане, Журнал    only a Super Admin; they live in super-admin.js (window.CS_SUPER)
   An administrator sees no tabs, only the reports. This file also switches the tabs (the address decides which one is open).
   The browser decides nothing about access: every table and function checks is_staff() or is_super_admin() (role + aal2)
   in the database. Texts from the database always go in with textContent (SEC-5). Bulgarian only, as all staff pages.
   Look (admin.css): a bento strip of counters, a graphite table with a deadline bar per report,
   and a graphite detail whose actions sit in a dock at the bottom. */
(() => {
  const { $, $$ } = CS;
  const PAGE = 50;
  const OPEN = ['new', 'sent', 'in_progress'];

  CS.addStrings({
    bg: {
      aTitle:'Админ <em>панел</em>', refresh:'Обнови', lead:(n, t) => `Отворени сигнали: ${n} · обновено в ${t}`, leadTabs:t => `Обновено в ${t}`,
      vOpen:n => `${n} ${n === 1 ? 'отворен' : 'отворени'}`, openAccount:'Отвори акаунта',
      deniedT:'Нямаш достъп', deniedX:'Тази страница е само за администраторите на общината.', toHome:'Към началото',
      attTitle:'Изискват внимание',
      tAll:'Всички', tAllTile:'Отворени сигнали', tSuspicious:'Подозрителни', tCritical:'Критични', tFirst:'Просрочена реакция', tResolve:'Просрочено решаване',
      tFailed:'Неуспешна доставка', tManual:'За ръчно уведомяване', tNoInst:'Без институция',
      noInstT:'Няма определена институция', noInstX:'Избери коя институция отговаря за проблема. Дотогава сигналът не може да се изпрати.', aPickInst:'Избери институция',
      sysErr:n => `Системни грешки за последните 24 ч: ${n}. Super Admin ги вижда в журнала.`, queued:n => `В опашката за изпращане: ${n}.`,
      searchLabel:'Търсене', searchPh:'№ или текст от сигнала',
      fStatus:'Статус', fCat:'Категория', fPrio:'Приоритет', fSort:'Подреждане',
      stOpen:'Отворени', stAny:'Всички статуси', allCats:'Всички категории', allPrio:'Всеки приоритет',
      sortNew:'Най-нови', sortOld:'Най-стари', sortPrio:'По приоритет', sortDue:'По срок за решаване',
      s_new:'Нов', s_sent:'Изпратен', s_in_progress:'В обработка', s_resolved:'Решен', s_closed:'Затворен', s_rejected:'Отхвърлен', s_withdrawn:'Оттеглен',
      review:'Чака преглед',
      p_critical:'Критичен', p_high:'Висок', p_medium:'Среден', p_low:'Нисък',
      found:n => `${n} ${n === 1 ? 'сигнал' : 'сигнала'}`, more:'Покажи още',
      emptyAll:'Няма сигнали по тези филтри.', emptyView:'Няма сигнали тук. Добре е.',
      lateFirst:'Просрочена първа реакция', lateResolve:'Просрочен срок за решаване', dispatchFailed:'Неуспешна доставка',
      dueAfter:'след одобрение', dueFirstLate:'реакция просрочена',
      close:'Затвори', publicPage:'Публична страница',
      secOriginal:'Текст от подателя', secPublic:'Публичен текст (пречистен)', secPlace:'Място', secPhotos:'Снимки', secDeadlines:'Срокове',
      secRouting:'Класификация и институция', secTimeline:'Хронология', secDispatch:'Изпращания към институции', secLinks:'Дубликати',
      submitter:'Подател', unknownUser:'Профилът е изтрит', submitted:'Подаден', firstAction:'Първо действие на администратор', none:'—',
      exactAddr:'Точен адрес (само за институцията)', publicAddr:'Публичен адрес', noAddr:'Адресът не е определен.',
      coords:'Координати', openMap:'Отвори в OpenStreetMap',
      noPhotos:'Няма снимки.', photoN:(i, n) => `Снимка ${i} от ${n}`, photoFail:'Снимките не се заредиха.',
      dueFirst:'Първа реакция', dueResolve:'Решаване', dueNone:'Сроковете тръгват след одобрение.', dueStopped:'Сроковете не важат за този статус.',
      category:'Категория', institution:'Институция', copyTo:'Копие до', noInst:'Неопределена институция', priority:'Приоритет',
      demo:'демо', manual:'ръчно', attempt:n => `Опит ${n}`, noDispatch:'Още не е изпращан.', resendReason:'Причина за повторно изпращане',
      d_queued:'В опашката', d_sending:'Изпраща се', d_sent:'Изпратено', d_delivered:'Доставено', d_failed:'Неуспешна доставка', d_manual:'Чака ръчно уведомяване', d_forwarded:'Препратено ръчно',
      dupOf:'Дубликат на сигнал', dupChildren:'Свързани с този сигнал',
      reasonsT:'Защо е подозрителен', r_email:'Имейл в текста', r_url:'Линк в текста', r_plate:'Регистрационен номер', r_phone_or_id:'Телефон или ЕГН',
      r_caps:'Почти само главни букви', r_repeat:'Много повторени знаци', r_ip_burst:'Много сигнали от един IP адрес за час',
      r_honeypot:'Попълнено скрито поле', r_too_fast:'Изпратен твърде бързо', r_same_text:'Същият текст като друг сигнал',
      r_profanity:'Нецензурни или обидни думи',
      rejectT:'Причина за отхвърляне', rj_insufficient_info:'Недостатъчна информация', rj_out_of_scope:'Извън компетенциите на общината', rj_inappropriate:'Неприемливо съдържание', rj_spam:'Спам',
      inIn:x => `след ${x}`, ago:x => `преди ${x}`, uMin:n => `${n} мин`, uH:n => `${n} ч`, uD:n => `${n} ${n === 1 ? 'ден' : 'дни'}`,
      eLoad:'Данните не се заредиха. Провери връзката и натисни „Обнови“.', eDetail:'Сигналът не се зареди.',
      eNotFound:'Няма сигнал с този номер.', eSession:'Сесията изтече. Влез отново.', docTitle:'Админ панел',
      // ── part 2: actions ──
      actions:'Действия', aApprove:'Одобри', aReject:'Отхвърли', aStatus:'Смени статуса', aClassify:'Класификация', aDuplicate:'Дубликат', aRestrict:'Ограничи подателя',
      cancel:'Отказ', confirm:'Потвърди',
      fApproveX:'Сигналът става публичен на картата, а сроковете тръгват от сега. Пречистеният текст по-горе е това, което ще видят всички.',
      fRejectReason:'Причина', fRejectNote:'Бележка до подателя', fRejectHint:'По желание. Подателят я вижда в имейла и в „Моите сигнали“. Не се публикува.',
      fNewStatus:'Нов статус', fPublicNote:'Публична бележка', fNoteHint:'По желание. Вижда се публично в хронологията на сигнала.', fNoteReq:'Задължително при „Затворен“. Вижда се публично — кратко и без лични данни.',
      fSub:'Подкатегория', fInst:'Институция', fReason:'Причина за промяната', fReasonHint:'Задължително. Записва се в журнала, не се публикува.',
      fClassHint:'Промени само това, което е нужно. Сроковете се преизчисляват при нов приоритет.',
      fMainNumber:'Номер на основния сигнал', fDupHint:'Този сигнал ще води към основния. Подателят ще следи хронологията на основния сигнал.',
      fDays:'За колко дни', fRestrictHint:'Подателят няма да може да подава нови сигнали. Действието се записва в журнала.', days:n => n === 0 ? 'Свали ограничението' : `${n} ${n === 1 ? 'ден' : 'дни'}`,
      okApprove:'Сигналът е одобрен', okReject:'Сигналът е отхвърлен', okStatus:'Статусът е сменен', okClassify:'Класификацията е сменена', okDuplicate:'Сигналът е свързан', okRestrict:'Подателят е ограничен', okUnrestrict:'Ограничението е свалено',
      eShort:n => `Поне ${n} знака.`, eChoose:'Избери стойност.', eNumber:'Въведи номер на сигнал.',
      e_version_conflict:'Друг администратор току-що промени сигнала. Заредихме новата версия — провери и опитай пак.',
      e_invalid_transition:'Това действие не е позволено при сегашния статус на сигнала.', e_note_required:'При „Затворен“ напиши кратка публична причина (поне 5 знака).',
      e_reason_required:'Напиши причина (поне 5 знака).', e_nothing_to_change:'Няма промяна за запазване.', e_invalid_subcategory:'Тази подкатегория не е активна.',
      e_invalid_institution:'Тази институция не е активна.', e_invalid_main_report:'Няма такъв публичен основен сигнал (или той самият е дубликат).',
      e_already_linked:'Сигналът вече е свързан или към него има свързани сигнали.', e_not_in_review:'Сигналът вече не чака преглед.',
      e_needs_review:'Първо одобри сигнала.', e_invalid_days:'Избери от 0 до 7 дни.', e_invalid_target:'Може да се ограничи само гражданин.',
      e_not_staff:'Служебната сесия изтече. Влез отново.',
      sessEnds:t => `Служебната сесия изтича в ${t}. Довърши започнатото и влез отново.`, sessLogin:'Влез отново', sessHide:'Скрий съобщението', e_report_not_found:'Сигналът не е намерен.', eAction:'Действието не мина. Опитай отново.',
      // ── part 3: sending to institutions ──
      aSend:'Изпрати към институцията', aResend:'Изпрати отново', aForward:'Отбележи като препратено',
      fSendX:'Писмото съдържа номера, категорията, заглавието, пречистения текст, точното място и линкове към снимките (важат 7 дни). Името и контактите на подателя не се изпращат.',
      fTo:'До', fCc:'Копие до', fNoEmail:'няма имейл — уведоми я ръчно и после отбележи „препратено“',
      fDemo:e => `Реалното изпращане за тази институция е изключено. Писмото отива на демо имейла: ${e}.`, fDemoNone:'Реалното изпращане е изключено, а демо имейлът не е настроен. Super Admin трябва да го попълни.',
      fResendX:n => `Това ще е опит ${n} от 5. Писмото се изпраща отново на всички получатели.`, fResendReason:'Причина за повторното изпращане',
      fNoInstX:'Сигналът няма институция. Първо я избери от „Класификация“.', fPausedX:'Изпращанията са спрени от Super Admin.',
      fForwardX:'Потвърди, че институцията е уведомена по друг начин (телефон, писмо).', fForwardQ:'Потвърждавам, че институцията е уведомена.',
      okSend:'Писмото е в опашката за изпращане', okResend:'Писмото е в опашката отново', okForward:'Отбелязано като препратено',
      pending:'Изпращането се обработва — обновява се само.', maxAttempts:'Достигнати са 5 опита за изпращане.',
      e_sending_paused:'Изпращанията са спрени от Super Admin.', e_no_institution:'Сигналът няма институция. Избери я от „Класификация“.',
      e_too_many_attempts:'Достигнати са 5 опита за изпращане.', e_no_demo_email:'Демо имейлът не е настроен. Super Admin трябва да го попълни.',
      e_invalid_dispatch:'Това изпращане вече не чака ръчно уведомяване.', eTick:'Сложи отметката, за да потвърдиш.'
    }
  });

  /* ═════════ Small helpers ═════════ */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const tr = (key, ...a) => { const v = CS.t(key); return typeof v === 'function' ? v(...a) : (v === undefined ? key : v); };
  const loc = () => 'bg-BG';
  const fmt = iso => iso ? new Date(iso).toLocaleString(loc(), { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : CS.t('none');
  function rel(iso) {
    const ms = new Date(iso) - Date.now(), a = Math.abs(ms);
    const x = a < 3600e3 ? tr('uMin', Math.max(1, Math.round(a / 60e3))) : a < 48 * 3600e3 ? tr('uH', Math.round(a / 3600e3)) : tr('uD', Math.round(a / 864e5));
    return ms >= 0 ? tr('inIn', x) : tr('ago', x);
  }
  const ICON = {
    alert:'<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',
    eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flag:'<path d="M5 21V4h11l-1.5 4L16 12H5"/>',
    mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    building:'<path d="M4 21V9l8-5 8 5v12M3 21h18M10 21v-5h4v5M9 12h.01M15 12h.01"/>',
    hand:'<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 4 15.5V12a1.5 1.5 0 0 1 3 0v1"/>',
    list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    pin:'<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>'
  };
  const svg = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  const pill = (cls, text) => el('span', 'a-pill ' + cls, text);
  const statusPill = r => r.needs_review && r.status === 'new' ? pill('st-review', CS.t('review')) : pill('st-' + r.status, CS.t('s_' + r.status));
  const prioPill = p => pill('pr-' + p, CS.t('p_' + p));

  /* PostGIS points come back from the API as hex EWKB ("0101000020E6…"), or as GeoJSON on some setups. → [lat, lng] */
  function point(v) {
    if (!v) return null;
    if (typeof v === 'object' && Array.isArray(v.coordinates)) return [v.coordinates[1], v.coordinates[0]];
    if (typeof v !== 'string' || !/^[0-9a-f]+$/i.test(v) || v.length < 42) return null;
    const bytes = new Uint8Array(v.match(/../g).map(h => parseInt(h, 16)));
    const dv = new DataView(bytes.buffer), le = bytes[0] === 1;
    const type = dv.getUint32(1, le);
    let off = 5;
    if (type & 0x20000000) off += 4;                 // SRID present
    if ((type & 0xffff) !== 1) return null;          // not a point
    return [dv.getFloat64(off + 8, le), dv.getFloat64(off, le)];
  }

  /* deadline state: "late" (red) = resolution overdue, "warn" (yellow) = first response overdue (ADM-14) */
  function lateness(r, a) {
    if (!a || r.needs_review || !OPEN.includes(r.status)) return null;
    const now = Date.now();
    if (a.resolve_due && new Date(a.resolve_due) < now) return 'late';
    if (r.status === 'new' && a.first_response_due && new Date(a.first_response_due) < now) return 'warn';
    return null;
  }

  let alertKey = null;
  function showAlert(key) { alertKey = key; $('#alert .alert-text').textContent = CS.t(key); $('#alert').classList.add('show'); }
  function hideAlert() { alertKey = null; $('#alert').classList.remove('show'); }

  /* ═════════ State ═════════ */
  let sb = null, cats = [], subs = [], insts = [], counts = null, openCount = null;
  const state = { view:'all', status:'open', cat:'', prio:'', sort:'newest', q:'' };
  let items = [], total = 0, seq = 0, failedIds = [];
  let settings = null;         // app_settings: sending_enabled, demo_email (staff can read)
  let openNumber = null, dSeq = 0, dMap = null, detail = null;     // the open report

  /* ═════════ Tabs ═════════
     The address decides what is open, so Back works and links can be shared between staff:
       #n=<number>            a report            #accounts, #sending, #log   the Super Admin tabs
       #accounts/<number>     the account of the person who submitted this report
     SUPER is window.CS_SUPER (super-admin.js) for a Super Admin and null for an administrator, who has no tabs. */
  const TABS = ['reports', 'accounts', 'sending', 'log'];
  let SUPER = null, tab = 'reports', routed = false;

  // the page behind an open detail must not scroll on narrow screens (admin.css); only the visible tab counts
  function syncDetailOpen() {
    document.body.classList.toggle('detail-open', tab === 'reports' ? openNumber !== null : !!SUPER && SUPER.detailOpen(tab));
    fitDetail();
  }
  /* The open report or account reaches exactly to the bottom of the screen and scrolls inside (super-admin.css), so its buttons
     stay in one place. Its top moves while the page scrolls, so the height is measured again. Not used on narrow screens. */
  function fitDetail() {
    const grid = $(tab === 'reports' ? '#grid' : '#u-grid');
    const top = Math.max(12, grid.getBoundingClientRect().top);
    document.body.style.setProperty('--dh', Math.max(320, Math.round(innerHeight - top - 12)) + 'px');
  }
  let fitTick = false;
  const fitSoon = () => { if (!fitTick) { fitTick = true; requestAnimationFrame(() => { fitTick = false; fitDetail(); }); } };
  addEventListener('scroll', fitSoon, { passive:true });
  addEventListener('resize', fitSoon);
  if (window.ResizeObserver) new ResizeObserver(fitSoon).observe($('#panel'));      // the counters or a note above changed height
  function showTab(t) {
    tab = SUPER && TABS.includes(t) ? t : 'reports';
    $('#pane-reports').hidden = tab !== 'reports';
    $('#pane-super').hidden = tab === 'reports';
    if (SUPER) {
      TABS.forEach(x => {
        const b = $('#tab-' + x), on = x === tab;
        b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
        $('#pane-' + x).hidden = !on;
      });
      SUPER.show(tab);
    }
    syncDetailOpen();
    if (tab === 'reports' && dMap) setTimeout(() => dMap && dMap.invalidateSize(), 60);   // the map was hidden with its tab
  }
  function goTab(t) { location.hash = t === 'reports' && openNumber !== null ? 'n=' + openNumber : t; }
  function route() {
    routed = true;
    const h = location.hash;
    let m = /^#n=(\d{1,12})$/.exec(h);
    if (m) {
      const n = +m[1], back = tab !== 'reports';
      showTab('reports');
      if (back && n === openNumber && actOpen) return;       // back to a report with an unfinished form: keep what is typed
      openDetail(n);
      return;
    }
    m = /^#accounts\/(\d{1,12})$/.exec(h);
    if (m && SUPER) { showTab('accounts'); SUPER.openSubmitter(m[1]); return; }
    const t = h.slice(1);
    if (SUPER && t !== 'reports' && TABS.includes(t)) { showTab(t); return; }
    showTab('reports');
    if (openNumber !== null) closeDetail();
  }
  addEventListener('hashchange', () => { if (sb) route(); });
  $$('#tabs [role="tab"]').forEach((b, i, all) => {
    b.addEventListener('click', () => goTab(b.dataset.tab));
    b.addEventListener('keydown', e => {           // arrow keys move between the tabs
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const next = all[(i + d + all.length) % all.length];
      next.focus(); goTab(next.dataset.tab);
    });
  });

  const VIEWS = [
    { id:'all', key:'tAll', tile:'tAllTile', icon:'list' },
    { id:'suspicious', key:'tSuspicious', icon:'eye', count:'out_suspicious_pending' },
    { id:'noinst', key:'tNoInst', icon:'building', count:'out_no_institution', tone:'yellow' },
    { id:'critical', key:'tCritical', icon:'alert', count:'out_critical_open', tone:'red' },
    { id:'first', key:'tFirst', icon:'clock', count:'out_first_response_overdue', tone:'yellow' },
    { id:'resolve', key:'tResolve', icon:'flag', count:'out_resolve_overdue', tone:'red' },
    { id:'failed', key:'tFailed', icon:'mail', count:'out_failed_dispatches', tone:'red' },
    { id:'manual', key:'tManual', icon:'hand', count:'out_manual_pending', tone:'yellow' }
  ];

  /* ═════════ Tiles: "needs attention" (the first one shows the open reports) ═════════ */
  function renderTiles() {
    const box = $('#tiles'); box.innerHTML = '';
    VIEWS.forEach(v => {
      const n = v.count ? (counts && counts[v.count] != null ? Number(counts[v.count]) : null) : openCount;
      const b = el('button', 'tile' + (v.id === 'all' ? ' tile-main' : '') + (v.tone && n ? ' tone-' + v.tone : '') + (v.count && n === 0 ? ' zero' : ''));
      b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', state.view === v.id);
      b.innerHTML = svg(v.icon, 'tile-ico');
      b.append(el('span', 'tile-label', CS.t(v.tile || v.key)));
      b.append(el('b', 'tile-n', n === null ? '·' : String(n)));
      b.addEventListener('click', () => { state.view = v.id; renderTiles(); renderFilters(); loadList(true); });
      box.append(b);
    });
    const note = $('#sys-note'); const parts = [];
    if (counts && Number(counts.out_system_errors_24h) > 0) parts.push(tr('sysErr', Number(counts.out_system_errors_24h)));
    if (counts && Number(counts.out_queued_dispatches) > 0) parts.push(tr('queued', Number(counts.out_queued_dispatches)));
    note.textContent = parts.join(' '); note.hidden = !parts.length;
  }

  /* ═════════ Filters ═════════ */
  const ddStatus = CS.dropdown($('#dd-status'), { label:() => CS.t('fStatus'), value:'open', isActive:v => v !== 'open',
    onChange:v => { state.status = v; loadList(true); } });
  const ddCat = CS.dropdown($('#dd-cat'), { label:() => CS.t('fCat'), value:'', isActive:v => !!v,
    onChange:v => { state.cat = v; loadList(true); } });
  const ddPrio = CS.dropdown($('#dd-prio'), { label:() => CS.t('fPrio'), value:'', isActive:v => !!v,
    onChange:v => { state.prio = v; loadList(true); } });
  const ddSort = CS.dropdown($('#dd-sort'), { label:() => CS.t('fSort'), value:'newest',
    onChange:v => { state.sort = v; loadList(true); } });

  function renderFilters() {
    ddStatus.update([{ value:'open', label:CS.t('stOpen') }, { value:'any', label:CS.t('stAny') },
      ...['new', 'sent', 'in_progress', 'resolved', 'closed', 'rejected', 'withdrawn'].map(s => ({ value:s, label:CS.t('s_' + s) }))], state.status);
    ddCat.update([{ value:'', label:CS.t('allCats') }, ...cats.map(c => ({ value:String(c.id), label:c.name }))], state.cat);
    ddPrio.update([{ value:'', label:CS.t('allPrio') }, ...['critical', 'high', 'medium', 'low'].map(p => ({ value:p, label:CS.t('p_' + p) }))], state.prio);
    ddSort.update([['newest', 'sortNew'], ['oldest', 'sortOld'], ['priority', 'sortPrio'], ['due', 'sortDue']].map(([v, k]) => ({ value:v, label:CS.t(k) })), state.sort);
    // a "needs attention" view fixes the status itself, so the status filter only applies to "All"
    $('#dd-status').classList.toggle('off', state.view !== 'all');
    const view = VIEWS.find(v => v.id === state.view);
    $('#list-h').textContent = CS.t(view.key);
  }

  /* ═════════ List ═════════ */
  // reports whose latest dispatch attempt failed / that wait for a manual notice
  async function dispatchReportIds(kind) {
    const { data, error } = await sb.from('report_dispatches').select('report_id, attempt, status').order('attempt', { ascending:false }).limit(1000);
    if (error) throw error;
    const latest = {};
    (data || []).forEach(d => { if (!latest[d.report_id] || d.attempt > latest[d.report_id].attempt) latest[d.report_id] = { attempt:d.attempt, statuses:[] }; });
    (data || []).forEach(d => { if (latest[d.report_id].attempt === d.attempt) latest[d.report_id].statuses.push(d.status); });
    if (kind === 'failed') return Object.keys(latest).filter(id => latest[id].statuses.includes('failed'));
    return [...new Set((data || []).filter(d => d.status === 'manual').map(d => d.report_id))];
  }

  // ADM-10: open reports that no institution is responsible for (e.g. "Друго"); a duplicate follows its main report
  const noInstitution = q => q.is('report_admin.institution_id', null).is('duplicate_of', null).eq('needs_review', false).in('status', OPEN);

  async function query(offset) {
    const nowIso = new Date().toISOString();
    let q = sb.from('reports').select(
      'id, number, title, status, needs_review, duplicate_of, created_at, subcategory_id, ' +
      'report_admin!inner(priority, institution_id, suspicious_reasons, first_response_due, resolve_due), ' +
      'report_private(original_title)', { count:'exact' });

    switch (state.view) {
      case 'suspicious': q = q.eq('needs_review', true).eq('status', 'new'); break;
      case 'noinst': q = noInstitution(q); break;
      case 'critical': q = q.eq('report_admin.priority', 'critical').eq('needs_review', false).in('status', OPEN); break;
      case 'first': q = q.eq('status', 'new').eq('needs_review', false).lt('report_admin.first_response_due', nowIso); break;
      case 'resolve': q = q.in('status', OPEN).eq('needs_review', false).lt('report_admin.resolve_due', nowIso); break;
      case 'failed': case 'manual': {
        const ids = await dispatchReportIds(state.view);
        if (state.view === 'failed') failedIds = ids;
        if (!ids.length) return { data:[], count:0 };
        q = q.in('id', ids.slice(0, 300));
        break;
      }
      default:
        if (state.status === 'open') q = q.in('status', OPEN);
        else if (state.status !== 'any') q = q.eq('status', state.status);
    }
    if (state.cat) {
      const ids = subs.filter(s => String(s.category_id) === state.cat).map(s => s.id);
      q = q.in('subcategory_id', ids.length ? ids : [-1]);
    }
    if (state.prio) q = q.eq('report_admin.priority', state.prio);
    const text = state.q.trim();
    if (/^№?\s*\d{1,12}$/.test(text)) q = q.eq('number', +text.replace(/\D/g, ''));
    else if (text.length >= 2) {
      const safe = text.replace(/[%_\\,()*."':]/g, ' ').trim().slice(0, 60);
      if (safe) q = q.or(`title.ilike.%${safe}%,description.ilike.%${safe}%`);
    }
    if (state.sort === 'oldest') q = q.order('created_at', { ascending:true });
    else if (state.sort === 'priority') q = q.order('report_admin(priority)', { ascending:true }).order('created_at', { ascending:false });
    else if (state.sort === 'due') q = q.order('report_admin(resolve_due)', { ascending:true, nullsFirst:false }).order('created_at', { ascending:true });
    else q = q.order('created_at', { ascending:false });
    return q.range(offset, offset + PAGE - 1);
  }

  async function loadList(reset) {
    const my = ++seq;
    if (reset) { items = []; $('#list').innerHTML = ''; $('#loading').hidden = false; $('#empty').hidden = true; $('#more').hidden = true; $('#count').textContent = ''; }
    renderFilters();
    try {
      const { data, count, error } = await query(reset ? 0 : items.length);
      if (my !== seq) return;
      if (error) throw error;
      items = reset ? (data || []) : items.concat(data || []);
      total = count || 0;
      hideAlert();
    } catch (e) {
      if (my !== seq) return;
      console.warn('[CallSliven] admin list:', e);
      showAlert(/JWT|session/i.test(e && e.message || '') ? 'eSession' : 'eLoad');
    }
    $('#loading').hidden = true;
    $('#more').classList.remove('loading'); $('#more').disabled = false;
    renderList();
  }

  /* the "deadline" cell: what is left until the resolution deadline, with a bar that fills from submission to the deadline */
  function dueCell(r, a, late) {
    const cell = el('span', 'c-due' + (late ? ' ' + late : ''));
    if (r.needs_review && r.status === 'new') { cell.classList.add('muted'); cell.textContent = CS.t('dueAfter'); return cell; }
    if (!OPEN.includes(r.status) || !a.resolve_due) { cell.classList.add('muted'); cell.textContent = CS.t('none'); return cell; }
    const start = new Date(r.created_at).getTime(), end = new Date(a.resolve_due).getTime();
    const part = late ? 1 : Math.min(1, Math.max(0.03, (Date.now() - start) / Math.max(1, end - start)));
    cell.append(el('span', 'c-due-t', late === 'warn' ? CS.t('dueFirstLate') : rel(a.resolve_due)));
    const bar = el('span', 'c-bar'), fill = el('i');
    fill.style.width = Math.round(part * 100) + '%';
    bar.append(fill); cell.append(bar);
    return cell;
  }

  function row(r) {
    const a = r.report_admin || {}, p = r.report_private || {};
    const s = subs.find(x => x.id === r.subcategory_id), c = s && cats.find(x => x.id === s.category_id);
    const late = lateness(r, a);
    const li = el('li', 'a-row' + (late ? ' ' + late : '') + (openNumber === r.number ? ' selected' : ''));
    const btn = el('a', 'a-row-link'); btn.href = '#n=' + r.number;
    if (late) btn.title = CS.t(late === 'late' ? 'lateResolve' : 'lateFirst');
    // staff read the submitter's own wording; the public title can differ (personal data removed)
    const main = el('span', 'c-main');
    main.append(el('span', 'a-row-title', p.original_title || r.title));
    const sub = el('span', 'a-row-sub', [c && c.name, s && s.name].filter(Boolean).join(' · ') + ' · ' + rel(r.created_at));
    if (failedIds.includes(r.id)) sub.prepend(pill('d-bad', CS.t('dispatchFailed')), ' ');
    main.append(sub);
    const st = el('span', 'c-st'); st.append(statusPill(r));
    const pr = el('span', 'c-pr'); if (a.priority) pr.append(prioPill(a.priority));
    btn.append(el('span', 'a-num', '№' + r.number), main, st, pr, dueCell(r, a, late));
    li.append(btn);
    return li;
  }

  function renderList() {
    const list = $('#list'); list.innerHTML = '';
    items.forEach(r => list.append(row(r)));
    $('#count').textContent = total ? tr('found', total) : '';
    $('#more').hidden = items.length >= total;
    const empty = !items.length && $('#loading').hidden && !alertKey;
    $('#empty').hidden = !empty;
    if (empty) $('#empty').textContent = CS.t(state.view === 'all' ? 'emptyAll' : 'emptyView');
  }
  $('#more').addEventListener('click', () => { $('#more').classList.add('loading'); $('#more').disabled = true; loadList(false); });

  let qTimer;
  $('#q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value; loadList(true); }, 350); });
  $('#search-form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(qTimer); state.q = $('#q').value; loadList(true); });

  /* ═════════ Counters ═════════ */
  async function loadCounts() {
    const [{ data, error }, noInst] = await Promise.all([
      sb.rpc('admin_attention_counts'),
      noInstitution(sb.from('reports').select('id, report_admin!inner(institution_id)', { count:'exact', head:true }))
    ]);
    if (error) {
      console.warn('[CallSliven] admin_attention_counts:', error);
      if (error.code === '42501') checkSession();          // no access any more: the staff session may be over
      return;
    }
    if (noInst.error) console.warn('[CallSliven] reports without an institution:', noInst.error);
    counts = { ...(Array.isArray(data) ? data[0] : data), out_no_institution:noInst.error ? null : noInst.count || 0 };
    renderTiles();
    // the "delivery failed" badge in the list, in every view
    if (Number(counts && counts.out_failed_dispatches) > 0) {
      try { failedIds = await dispatchReportIds('failed'); renderList(); } catch (e) { console.warn('[CallSliven] dispatches:', e); }
    } else if (failedIds.length) { failedIds = []; renderList(); }
    const open = await sb.from('reports').select('id', { count:'exact', head:true }).in('status', OPEN);
    if (!open.error) {
      openCount = open.count || 0;
      renderTiles();
      const at = new Date().toLocaleTimeString(loc(), { hour:'2-digit', minute:'2-digit' });
      // with tabs the number of open reports is on the first tab, so the line under the title is only the time
      $('#lead').textContent = SUPER ? tr('leadTabs', at) : tr('lead', openCount, at);
      $('#val-reports').textContent = tr('vOpen', openCount);
    }
  }

  /* ═════════ Detail ═════════ */
  function section(titleKey, cls = '') {
    const s = el('section', 'd-sec ' + cls);
    s.append(el('h3', 'd-h', CS.t(titleKey)));
    return s;
  }
  const fact = (label, value, cls = '') => {
    const d = el('div', 'fact ' + cls);
    d.append(el('dt', null, label));
    const dd = el('dd'); if (value instanceof Node) dd.append(value); else dd.textContent = value; d.append(dd);
    return d;
  };

  async function openDetail(number) {
    const my = ++dSeq;
    if (number !== openNumber) actOpen = null;
    openNumber = number;
    $$('#list .a-row').forEach(li => li.classList.toggle('selected', li.querySelector('.a-num').textContent === '№' + number));
    $('#detail').hidden = false; $('#grid').classList.add('with-detail'); syncDetailOpen();
    $('#d-loading').hidden = false; $('#d-body').hidden = true; $('#d-alert').classList.remove('show');
    try {
      const { data:r, error } = await sb.from('reports')
        .select('*, report_admin(*), report_private(original_title, original_description, exact_point, exact_address, reject_reason, reject_note, user_id, created_at)')
        .eq('number', number).maybeSingle();
      if (error) throw error;
      if (my !== dSeq) return;
      if (!r) { $('#d-loading').hidden = true; $('#d-alert .alert-text').textContent = CS.t('eNotFound'); $('#d-alert').classList.add('show'); return; }
      const [ev, ph, ds, nm, master, children] = await Promise.all([
        sb.from('report_events').select('status, note, created_at').eq('report_id', r.id).order('created_at').order('id'),
        sb.from('report_photos').select('position, path').eq('report_id', r.id).order('position'),
        sb.from('report_dispatches').select('id, institution_id, recipient_role, attempt, status, to_email, is_demo, resend_reason, error, created_at, updated_at').eq('report_id', r.id).order('attempt', { ascending:false }).order('recipient_role', { ascending:false }),
        sb.rpc('staff_get_submitter_name', { p_report_id:r.id }),
        r.duplicate_of ? sb.from('reports').select('number, status').eq('id', r.duplicate_of).maybeSingle() : { data:null },
        sb.from('reports').select('number, status').eq('duplicate_of', r.id).order('number')
      ]);
      if (my !== dSeq) return;
      let urls = [];
      const paths = (ph.data || []).map(p => p.path);
      if (paths.length) {
        const signed = await sb.storage.from('report-photos').createSignedUrls(paths, 600);   // 10 minutes, staff only (Storage rules)
        urls = signed.error ? null : (signed.data || []).map(x => x.signedUrl).filter(Boolean);
      }
      if (my !== dSeq) return;
      const name = Array.isArray(nm.data) ? nm.data[0] : nm.data;
      detail = { r, events:ev.data || [], urls, photoCount:paths.length, dispatches:ds.data || [], name, master:master.data, children:children.data || [] };
      renderDetail();
    } catch (e) {
      if (my !== dSeq) return;
      console.warn('[CallSliven] admin detail:', e);
      $('#d-loading').hidden = true; $('#d-alert .alert-text').textContent = CS.t('eDetail'); $('#d-alert').classList.add('show');
    }
  }

  function closeDetail() {
    dSeq++; openNumber = null; detail = null;
    if (dMap) { dMap.remove(); dMap = null; }
    $('#detail').hidden = true; $('#grid').classList.remove('with-detail'); syncDetailOpen();
    $$('#list .a-row.selected').forEach(li => li.classList.remove('selected'));
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }
  $('#d-close').addEventListener('click', closeDetail);
  addEventListener('keydown', e => { if (e.key === 'Escape' && tab === 'reports' && openNumber !== null && !document.querySelector('.dd.open')) closeDetail(); });

  let shown = null;            // the report drawn last: the same one keeps its place when a form opens, another one starts from the top
  function renderDetail() {
    if (!detail) return;
    const card = $('#detail .detail-card'), keep = shown === detail.r.number && !$('#d-body').hidden ? card.scrollTop : 0;
    shown = detail.r.number;
    const { r, events, urls, photoCount, dispatches, name, master, children } = detail;
    const a = r.report_admin || {}, p = r.report_private || {};
    const s = subs.find(x => x.id === r.subcategory_id), c = s && cats.find(x => x.id === s.category_id);
    const inst = id => insts.find(i => i.id === id);
    const body = $('#d-body'); body.innerHTML = '';

    // head
    const head = el('div', 'd-head');
    const line = el('div', 'd-pills');
    line.append(el('span', 'a-num big', '№' + r.number), statusPill(r));
    if (a.priority) line.append(prioPill(a.priority));
    const late = lateness(r, a);
    if (late) line.append(pill('late-' + late, CS.t(late === 'late' ? 'lateResolve' : 'lateFirst')));
    head.append(line, el('h2', 'd-title', p.original_title || r.title));
    const subLine = el('p', 'd-sub', [c && c.name, s && s.name].filter(Boolean).join(' · '));
    if (['new', 'sent', 'in_progress', 'resolved', 'closed'].includes(r.status) && !r.needs_review) {
      const link = el('a', 'link', CS.t('publicPage') + ' →'); link.href = 'report.html?number=' + r.number; link.target = '_blank'; link.rel = 'noopener';
      subLine.append(' · ', link);
    }
    head.append(subLine);
    body.append(head);

    // suspicious reasons
    if (r.needs_review && (a.suspicious_reasons || []).length) {
      const box = el('div', 'd-box warn');
      box.append(el('b', null, CS.t('reasonsT')));
      const ul = el('ul');
      a.suspicious_reasons.forEach(x => ul.append(el('li', null, tr('r_' + x) === 'r_' + x ? x : tr('r_' + x))));
      box.append(ul); body.append(box);
    }
    if (r.status === 'rejected' && p.reject_reason) {
      const box = el('div', 'd-box bad');
      box.append(el('b', null, CS.t('rejectT')), el('span', null, tr('rj_' + p.reject_reason)));
      if (p.reject_note) box.append(el('p', null, p.reject_note));
      body.append(box);
    }

    // ADM-10: nobody is responsible yet; the first button in the dock chooses an institution
    if (!a.institution_id && !r.duplicate_of && OPEN.includes(r.status)) {
      const box = el('div', 'd-box warn noinst');
      box.append(el('b', null, CS.t('noInstT')), el('span', null, CS.t('noInstX')));
      body.append(box);
    }

    // texts
    const t = section('secOriginal');
    const facts = el('dl', 'facts plain');
    const who = el('span', null, name && (name.out_first_name || name.out_last_name)
      ? [name.out_first_name, name.out_last_name].filter(Boolean).join(' ') : CS.t('unknownUser'));
    const submitter = fact(CS.t('submitter'), who);
    if (SUPER && p.user_id) {                // straight to the submitter's account; only a Super Admin has the Accounts tab
      const acc = el('a', 'link d-acc', CS.t('openAccount') + ' →'); acc.href = '#accounts/' + r.number;
      submitter.querySelector('dd').append(acc);
    }
    facts.append(submitter);
    facts.append(fact(CS.t('submitted'), fmt(p.created_at || r.created_at)));
    t.append(facts, el('p', 'd-text', p.original_description || r.description));
    body.append(t);
    if ((p.original_title && p.original_title !== r.title) || (p.original_description && p.original_description !== r.description)) {
      const pub = section('secPublic', 'muted');
      pub.append(el('p', 'd-text strong', r.title), el('p', 'd-text', r.description));
      body.append(pub);
    }

    // deadlines
    const dl = section('secDeadlines');
    if (r.needs_review && r.status === 'new') dl.append(el('p', 'd-note', CS.t('dueNone')));
    else if (!OPEN.includes(r.status)) dl.append(el('p', 'd-note', CS.t('dueStopped')));
    else {
      const f = el('dl', 'facts');
      const due = (key, iso, overdue) => {
        const v = el('span', overdue ? 'due ' + overdue : 'due');
        v.textContent = iso ? fmt(iso) + ' · ' + rel(iso) : CS.t('none');
        return fact(CS.t(key), v, overdue ? 'is-' + overdue : '');
      };
      const now = Date.now();
      f.append(due('dueFirst', a.first_response_due, r.status === 'new' && a.first_response_due && new Date(a.first_response_due) < now ? 'warn' : ''));
      f.append(due('dueResolve', a.resolve_due, a.resolve_due && new Date(a.resolve_due) < now ? 'late' : ''));
      dl.append(f);
    }
    if (a.first_admin_action_at) { const f2 = el('dl', 'facts one'); f2.append(fact(CS.t('firstAction'), fmt(a.first_admin_action_at))); dl.append(f2); }
    body.append(dl);

    // routing
    const ro = section('secRouting');
    const rf = el('dl', 'facts plain');
    rf.append(fact(CS.t('priority'), a.priority ? prioPill(a.priority) : CS.t('none')));
    rf.append(fact(CS.t('institution'), a.institution_id ? (inst(a.institution_id) || {}).name || '#' + a.institution_id : CS.t('noInst'), a.institution_id ? '' : 'warn'));
    if (a.cc_institution_id && a.cc_institution_id !== a.institution_id) rf.append(fact(CS.t('copyTo'), (inst(a.cc_institution_id) || {}).name || '#' + a.cc_institution_id));
    ro.append(rf); body.append(ro);

    // place
    const pl = section('secPlace');
    const pf = el('dl', 'facts plain');
    pf.append(fact(CS.t('exactAddr'), p.exact_address || CS.t('noAddr')));
    pf.append(fact(CS.t('publicAddr'), r.public_address || CS.t('none')));
    pl.append(pf);
    const ll = point(p.exact_point);
    if (ll) {
      const m = el('div', 'd-map'); m.id = 'd-map'; pl.append(m);
      const meta = el('p', 'd-coords');
      meta.append(CS.t('coords') + ': ' + ll[0].toFixed(5) + ', ' + ll[1].toFixed(5) + ' · ');
      const osm = el('a', 'link', CS.t('openMap')); osm.target = '_blank'; osm.rel = 'noopener';
      osm.href = `https://www.openstreetmap.org/?mlat=${ll[0]}&mlon=${ll[1]}#map=18/${ll[0]}/${ll[1]}`;
      meta.append(osm); pl.append(meta);
    }
    body.append(pl);

    // photos (staff only; the public pages never show them)
    const ps = section('secPhotos');
    if (!photoCount) ps.append(el('p', 'd-note', CS.t('noPhotos')));
    else if (urls === null) ps.append(el('p', 'd-note bad', CS.t('photoFail')));
    else {
      const g = el('div', 'd-photos');
      urls.forEach((u, i) => {
        const aEl = el('a'); aEl.href = u; aEl.target = '_blank'; aEl.rel = 'noopener';
        const img = el('img'); img.src = u; img.alt = tr('photoN', i + 1, urls.length); img.loading = 'lazy';
        aEl.append(img); g.append(aEl);
      });
      ps.append(g);
    }
    body.append(ps);

    // duplicates
    if (master || children.length) {
      const du = section('secLinks');
      const link = x => { const aEl = el('a', 'link', '№' + x.number); aEl.href = '#n=' + x.number; return aEl; };
      if (master) { const pp = el('p'); pp.append(CS.t('dupOf') + ' ', link(master)); du.append(pp); }
      if (children.length) {
        const pp = el('p'); pp.append(CS.t('dupChildren') + ': ');
        children.forEach((x, i) => { if (i) pp.append(', '); pp.append(link(x)); });
        du.append(pp);
      }
      body.append(du);
    }

    // dispatches
    const dsec = section('secDispatch');
    if (!dispatches.length) dsec.append(el('p', 'd-note', CS.t('noDispatch')));
    else {
      const ul = el('ul', 'd-dispatch');
      dispatches.forEach(d => {
        const li = el('li', 'dis-' + d.status);
        const top = el('div', 'dis-top');
        top.append(el('b', null, tr('attempt', d.attempt)), el('span', null, ((inst(d.institution_id) || {}).name || '#' + d.institution_id) + (d.recipient_role === 'cc' ? ' (' + CS.t('copyTo').toLowerCase() + ')' : '')));
        top.append(pill('d-' + d.status, CS.t('d_' + d.status)));
        if (d.is_demo) top.append(pill('d-demo', CS.t('demo')));
        li.append(top);
        li.append(el('span', 'dis-meta', [d.to_email, fmt(d.updated_at || d.created_at)].filter(Boolean).join(' · ')));
        if (d.resend_reason) li.append(el('span', 'dis-meta', CS.t('resendReason') + ': ' + d.resend_reason));
        if (d.error) li.append(el('span', 'dis-err', d.error));
        if (d.status === 'manual') {                // institution without email: an administrator notifies it by hand
          const fb = el('button', 'btn btn-sm btn-soft dis-btn', CS.t('aForward')); fb.type = 'button';
          fb.addEventListener('click', () => { actOpen = 'forward'; forwardId = d.id; renderDetail(); });
          li.append(fb);
        }
        ul.append(li);
      });
      dsec.append(ul);
      if (dispatches.some(d => d.status === 'queued' || d.status === 'sending')) dsec.append(el('p', 'd-note', CS.t('pending')));
    }
    body.append(dsec);

    // timeline
    const tl = section('secTimeline');
    const ol = el('ol', 'd-tl');
    events.forEach(e => {
      const li = el('li');
      li.append(pill('st-' + e.status, CS.t('s_' + e.status)), el('time', null, fmt(e.created_at)));
      if (e.note) li.append(el('span', 'tl-note', e.note));
      ol.append(li);
    });
    tl.append(ol); body.append(tl);

    // the actions go last: a dock that stays at the bottom of the detail (admin.css)
    renderActions(body);

    $('#d-loading').hidden = true; body.hidden = false;
    // the queue is sent every minute (send-emails); while something waits, the detail checks again every 15 s
    if (dispatches.some(d => d.status === 'queued' || d.status === 'sending')) {
      const mySeq = dSeq, n = openNumber;
      setTimeout(() => { if (mySeq === dSeq && openNumber === n && tab === 'reports' && !actOpen && !document.hidden) openDetail(n); }, 15000);
    }
    if (!actOpen) $('#detail').scrollTop = 0;
    card.scrollTop = keep;
    if (dMap) { dMap.remove(); dMap = null; }
    if (ll && window.L) {
      dMap = L.map('d-map', { scrollWheelZoom:false, zoomControl:true }).setView(ll, 17);
      CS.tiles(dMap);
      L.circleMarker(ll, { radius:9, color:'#fff', weight:3, fillColor:'#1F7A3A', fillOpacity:1 }).addTo(dMap);
      setTimeout(() => dMap && dMap.invalidateSize(), 60);
    }
  }

  /* ═════════ Part 2: actions (ADM-6, 7, 8, 9, 15) ═════════
     Every action is a database function that checks the role and MFA, the allowed status change and the record
     version (optimistic locking, ADM-15), and writes the history and the Audit Log in the same transaction.
     The buttons only offer what the database would allow; the database still decides. */
  const REJECT_REASONS = ['insufficient_info', 'out_of_scope', 'inappropriate', 'spam'];
  const NEXT_STATUS = { new:['closed'], sent:['in_progress', 'resolved', 'closed'], in_progress:['resolved', 'closed'] };
  let actOpen = null;          // which form is open: send | resend | forward | approve | reject | status | classify | duplicate | restrict
  let forwardId = null;        // the dispatch to mark as forwarded by hand

  function availableActions(r, a, p, children) {
    const list = [];
    // part 3: the first send, then "send again" (up to 5 attempts in all)
    const ds = detail.dispatches, attempts = ds.length ? Math.max(...ds.map(d => d.attempt)) : 0;
    // without an institution there is nobody to send to: choosing one comes first (ADM-10)
    const pick = !a.institution_id && !r.duplicate_of && !r.needs_review && OPEN.includes(r.status);
    if (pick) list.push('classify');
    else if (!r.needs_review && OPEN.includes(r.status) && attempts < 5) list.push(attempts ? 'resend' : 'send');
    if (r.needs_review && r.status === 'new') list.push('approve');
    if (r.status === 'new') list.push('reject');
    if (!r.needs_review && NEXT_STATUS[r.status]) list.push('status');
    if (OPEN.includes(r.status) && !pick) list.push('classify');
    if (OPEN.includes(r.status) && !r.duplicate_of && !children.length) list.push('duplicate');
    if (p.user_id) list.push('restrict');
    return list;
  }
  const ACT = {
    send:     { key:'aSend',     cls:'btn-accent' },
    resend:   { key:'aResend',   cls:'btn-accent' },
    approve:  { key:'aApprove',  cls:'btn-accent' },
    reject:   { key:'aReject',   cls:'btn-danger-soft' },
    status:   { key:'aStatus',   cls:'btn-soft' },
    classify: { key:'aClassify', cls:'btn-soft' },
    duplicate:{ key:'aDuplicate',cls:'btn-soft' },
    restrict: { key:'aRestrict', cls:'btn-danger-soft' }
  };

  function renderActions(body) {
    const { r, children } = detail, a = r.report_admin || {}, p = r.report_private || {};
    const list = availableActions(r, a, p, children);
    if (!list.length && actOpen !== 'forward') return;
    const sec = el('section', 'd-actions');
    sec.append(el('h3', 'd-h sr-only', CS.t('actions')));
    // an open form sits above the buttons, inside the dock
    if (actOpen && (list.includes(actOpen) || actOpen === 'forward')) sec.append(actionForm(actOpen, r, a, p));
    const bar = el('div', 'act-bar');
    list.forEach(k => {
      const pick = k === 'classify' && list[0] === k;                 // no institution yet: this is the main button
      const b = el('button', 'btn btn-sm ' + (pick ? 'btn-accent' : ACT[k].cls) + (actOpen === k ? ' on' : ''), CS.t(pick ? 'aPickInst' : ACT[k].key));
      b.type = 'button'; b.setAttribute('aria-expanded', actOpen === k);
      b.addEventListener('click', () => { actOpen = actOpen === k ? null : k; renderDetail(); });
      bar.append(b);
    });
    sec.append(bar);
    body.append(sec);
  }

  // small form helpers
  function formField(labelKey, control, hintKey) {
    const f = el('div', 'act-field');
    const l = el('label', 'act-label', CS.t(labelKey));
    if (control.id) l.htmlFor = control.id;
    f.append(l, control);
    if (hintKey) f.append(el('p', 'act-hint', CS.t(hintKey)));
    return f;
  }
  function textArea(id, max) { const t = el('textarea', 'input act-input'); t.id = id; t.maxLength = max; t.rows = 3; return t; }
  function ddBox(label, options, value, onChange) {
    const box = el('div');
    const dd = CS.dropdown(box, { label:() => CS.t(label), value, onChange });
    dd.update(options, value);
    return { box, dd };
  }

  function actionForm(kind, r, a, p) {
    const form = el('form', 'act-form'); form.noValidate = true;
    const err = el('p', 'act-err'); err.setAttribute('role', 'alert');
    let read;                                   // returns { fn, args, ok } or throws a message key
    if (kind === 'approve') {
      form.append(el('p', 'act-text', CS.t('fApproveX')));
      read = () => ({ fn:'admin_approve_suspicious', args:{}, ok:'okApprove' });
    }
    if (kind === 'reject') {
      const reason = ddBox('fRejectReason', [{ value:'', label:'—' }, ...REJECT_REASONS.map(x => ({ value:x, label:CS.t('rj_' + x) }))], '');
      const note = textArea('act-note', 500);
      form.append(formField('fRejectReason', reason.box), formField('fRejectNote', note, 'fRejectHint'));
      read = () => {
        if (!reason.dd.value) throw 'eChoose';
        return { fn:'admin_reject_report', args:{ p_reason:reason.dd.value, p_note:note.value.trim() || null }, ok:'okReject' };
      };
    }
    if (kind === 'status') {
      const opts = NEXT_STATUS[r.status].map(x => ({ value:x, label:CS.t('s_' + x) }));
      const hint = el('p', 'act-hint');
      const setHint = v => { hint.textContent = CS.t(v === 'closed' ? 'fNoteReq' : 'fNoteHint'); };
      const target = ddBox('fNewStatus', opts, opts[0].value, setHint);
      const note = textArea('act-note', 300);
      const field = formField('fPublicNote', note); field.append(hint);
      setHint(opts[0].value);
      form.append(formField('fNewStatus', target.box), field);
      read = () => {
        const n = note.value.trim();
        if (target.dd.value === 'closed' && n.length < 5) throw ['eShort', 5];
        return { fn:'admin_change_status', args:{ p_new_status:target.dd.value, p_public_note:n || null }, ok:'okStatus' };
      };
    }
    if (kind === 'classify') {
      const subOpts = cats.flatMap(c => subs.filter(s => s.category_id === c.id).map(s => ({ value:String(s.id), label:c.name + ' · ' + s.name })));
      const sub = ddBox('fSub', subOpts, String(r.subcategory_id));
      const instOpts = insts.filter(i => i.active !== false || i.id === a.institution_id).map(i => ({ value:String(i.id), label:i.name }));
      const inst = ddBox('fInst', [{ value:'', label:CS.t('noInst') }, ...instOpts], a.institution_id ? String(a.institution_id) : '');
      const prio = ddBox('fPrio', ['critical', 'high', 'medium', 'low'].map(x => ({ value:x, label:CS.t('p_' + x) })), a.priority);
      const reason = textArea('act-reason', 500);
      form.append(el('p', 'act-text', CS.t('fClassHint')), formField('fSub', sub.box), formField('fInst', inst.box), formField('fPrio', prio.box),
        formField('fReason', reason, 'fReasonHint'));
      read = () => {
        const args = {
          p_subcategory_id: sub.dd.value !== String(r.subcategory_id) ? +sub.dd.value : null,
          p_institution_id: inst.dd.value && inst.dd.value !== String(a.institution_id || '') ? +inst.dd.value : null,
          p_priority: prio.dd.value !== a.priority ? prio.dd.value : null
        };
        if (args.p_subcategory_id === null && args.p_institution_id === null && args.p_priority === null) throw 'e_nothing_to_change';
        if (reason.value.trim().length < 5) throw ['eShort', 5];
        return { fn:'admin_set_classification', args:{ ...args, p_reason:reason.value.trim() }, ok:'okClassify' };
      };
    }
    if (kind === 'duplicate') {
      const num = el('input', 'input act-input'); num.id = 'act-main'; num.inputMode = 'numeric'; num.maxLength = 12; num.autocomplete = 'off';
      form.append(formField('fMainNumber', num, 'fDupHint'));
      read = () => {
        const n = num.value.replace(/\D/g, '');
        if (!n) throw 'eNumber';
        if (+n === r.number) throw 'e_invalid_main_report';
        return { fn:'admin_link_duplicate', args:{ p_main_number:+n }, ok:'okDuplicate' };
      };
    }
    if (kind === 'send' || kind === 'resend') {
      const ds = detail.dispatches, next = ds.length ? Math.max(...ds.map(d => d.attempt)) + 1 : 1;
      form.append(el('p', 'act-text', kind === 'send' ? CS.t('fSendX') : tr('fResendX', next)));
      // who gets it: the main institution and the copy (if any), as admin_send_report will choose
      const rec = [[a.institution_id, 'fTo'], [a.cc_institution_id !== a.institution_id ? a.cc_institution_id : null, 'fCc']].filter(x => x[0]);
      const ul = el('ul', 'act-rec');
      let anyDemo = false;
      rec.forEach(([id, key]) => {
        const i = insts.find(x => x.id === id) || { name:'#' + id };
        const li = el('li'); li.append(el('b', null, CS.t(key) + ': '), document.createTextNode(i.name));
        li.append(el('span', 'act-rec-mail', i.email ? ' · ' + i.email : ' · ' + CS.t('fNoEmail')));
        if (i.email && !i.real_send) anyDemo = true;
        ul.append(li);
      });
      if (rec.length) form.append(ul);
      const blocked = !a.institution_id ? 'fNoInstX' : settings && settings.sending_enabled === false ? 'fPausedX' : null;
      if (blocked) form.append(el('p', 'act-warn', CS.t(blocked)));
      else if (anyDemo) form.append(el('p', 'act-warn soft', settings && settings.demo_email ? tr('fDemo', settings.demo_email) : CS.t('fDemoNone')));
      let reason = null;
      if (kind === 'resend') { reason = textArea('act-reason', 500); form.append(formField('fResendReason', reason, 'fReasonHint')); }
      read = () => {
        if (blocked) throw blocked;
        if (reason && reason.value.trim().length < 5) throw ['eShort', 5];
        return { fn:'admin_send_report', args:{ p_reason:reason ? reason.value.trim() : null }, ok:kind === 'send' ? 'okSend' : 'okResend' };
      };
    }
    if (kind === 'forward') {
      const id = forwardId;
      const chk = el('label', 'act-check');
      const box = el('input'); box.type = 'checkbox'; box.id = 'act-fwd';
      chk.append(box, el('span', null, CS.t('fForwardQ')));
      form.append(el('p', 'act-text', CS.t('fForwardX')), chk);
      read = () => {
        if (!box.checked) throw 'eTick';
        return { fn:'admin_mark_forwarded', args:{ p_dispatch_id:id }, ok:'okForward' };
      };
    }
    if (kind === 'restrict') {
      const days = ddBox('fDays', [1, 2, 3, 4, 5, 6, 7, 0].map(n => ({ value:String(n), label:tr('days', n) })), '7');
      const reason = textArea('act-reason', 500);
      form.append(el('p', 'act-text', CS.t('fRestrictHint')), formField('fDays', days.box), formField('fReason', reason, 'fReasonHint'));
      read = () => {
        if (reason.value.trim().length < 5) throw ['eShort', 5];
        const d = +days.dd.value;
        return { fn:'admin_restrict_user', args:{ p_user_id:p.user_id, p_days:d, p_reason:reason.value.trim() }, ok:d ? 'okRestrict' : 'okUnrestrict', noVersion:true };
      };
    }

    const nav = el('div', 'act-nav');
    const go = el('button', 'btn btn-sm ' + (kind === 'reject' || kind === 'restrict' ? 'btn-danger' : 'btn-accent'));
    go.type = 'submit'; go.innerHTML = '<span class="spin" aria-hidden="true"></span>'; go.append(el('span', null, CS.t({ approve:'aApprove', reject:'aReject', send:'aSend', resend:'aResend' }[kind] || 'confirm')));
    const no = el('button', 'btn btn-sm btn-ghost', CS.t('cancel')); no.type = 'button';
    no.addEventListener('click', () => { actOpen = null; renderDetail(); });
    nav.append(no, go);
    form.append(err, nav);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.textContent = ''; err.classList.remove('show');
      let job;
      try { job = read(); }
      catch (k) { err.textContent = Array.isArray(k) ? tr(k[0], k[1]) : CS.t(k); err.classList.add('show'); return; }
      go.classList.add('loading'); go.disabled = true; no.disabled = true;
      const args = job.noVersion ? job.args : { p_report_id:r.id, p_expected_version:a.version, ...job.args };
      const { error } = await sb.rpc(job.fn, args);
      go.classList.remove('loading'); go.disabled = false; no.disabled = false;
      if (error) {
        console.warn('[CallSliven] ' + job.fn + ':', error);
        const code = ['version_conflict', 'invalid_transition', 'note_required', 'reason_required', 'nothing_to_change', 'invalid_subcategory',
          'invalid_institution', 'invalid_main_report', 'already_linked', 'not_in_review', 'needs_review', 'invalid_days', 'invalid_target',
          'not_staff', 'report_not_found', 'sending_paused', 'no_institution', 'too_many_attempts', 'no_demo_email', 'invalid_dispatch'
        ].find(c => (error.message || '').includes(c));
        if (code === 'version_conflict') { actOpen = null; toast(CS.t('e_version_conflict')); return refreshAll(); }
        err.textContent = CS.t(code ? 'e_' + code : 'eAction'); err.classList.add('show');
        return;
      }
      actOpen = null;
      toast(CS.t(job.ok));
      refreshAll();
      if (SUPER) SUPER.afterChange();                        // the action is in the log at once
    });
    setTimeout(() => { const f = form.querySelector('textarea, input, .dd-btn'); f && f.focus({ preventScroll:true }); }, 30);
    return form;
  }

  let toastT;
  function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }
  // after an action: the detail, the list and the counters all show the new state
  async function loadSettings() {
    const { data, error } = await sb.from('app_settings').select('sending_enabled, demo_email').maybeSingle();
    if (error) console.warn('[CallSliven] app_settings:', error);
    settings = data || null;
  }
  async function loadInstitutions() {
    const { data, error } = await sb.from('institutions').select('id, name, email, real_send, active').order('name');
    if (error) { console.warn('[CallSliven] institutions (migration 021 applied?):', error); return; }
    insts = data || [];
  }
  async function refreshAll() {
    const n = openNumber;
    await Promise.all([loadCounts(), loadList(true), loadSettings()]);
    if (n !== null && n === openNumber) await openDetail(n);
  }

  /* ═════════ Refresh: the open tab, and the counters always ═════════ */
  $('#refresh').addEventListener('click', async () => {
    const b = $('#refresh'); b.disabled = true;
    if (tab === 'reports') {
      await Promise.all([loadCounts(), loadList(true)]);
      if (openNumber !== null) await openDetail(openNumber);
    } else await Promise.all([loadCounts(), SUPER.refresh(tab)]);
    b.disabled = false;
  });

  /* ═════════ The staff session: 8 hours from the code on the phone (ADM-1) ═════════
     The limit is in the database (staff_session_left, migration 036): after it is_staff() is false and nothing opens.
     The page only warns 10 minutes earlier, and at the end logs out, so no report stays on an unattended screen. */
  const SESSION_WARN = 10 * 60e3;
  let sessionEnds = 0, sessionOver = false, sessionNoted = false;
  async function endSession(expired) {
    if (sessionOver) return;
    sessionOver = true;
    $('#panel').hidden = true;
    try {
      const { error } = await sb.auth.signOut({ scope:'local' });       // this browser only
      if (error) throw error;
    } catch (e) {
      // no answer from the server: forget the session here, or the log-in page would send the person straight back
      try { Object.keys(localStorage).filter(k => /^sb-.+-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (x) {}
    }
    location.href = 'auth.html?next=admin.html' + (expired ? '&ended=1' : '') + '#login';      // ended=1: the log-in page says why
  }
  // true = the panel can stay open. No answer (no connection) is not a reason to log out: without the database nothing opens anyway.
  async function checkSession() {
    const { data, error } = await sb.rpc('staff_session_left');
    if (error) { console.warn('[CallSliven] staff_session_left (migration 036 applied?):', error); return true; }
    if (!data) { endSession(true); return false; }
    sessionEnds = Date.now() + data * 1000;
    sessionTick();
    return true;
  }
  function sessionTick() {
    if (!sessionEnds || sessionOver) return;
    const left = sessionEnds - Date.now();
    if (left <= 0) { sessionEnds = 0; checkSession(); return; }           // the database decides, not the clock of this computer
    if (left > SESSION_WARN || sessionNoted) return;
    sessionNoted = true;
    const box = el('div', 'a-session'); box.id = 'session-note'; box.setAttribute('role', 'status');
    const b = el('button', 'btn btn-sm btn-ghost', CS.t('sessLogin')); b.type = 'button';
    b.addEventListener('click', () => endSession(false));
    box.append(el('span', null, tr('sessEnds', new Date(sessionEnds).toLocaleTimeString(loc(), { hour:'2-digit', minute:'2-digit' }))), b);
    const x = el('button', 'a-session-x', '×'); x.type = 'button'; x.setAttribute('aria-label', CS.t('sessHide'));
    x.addEventListener('click', () => box.remove());
    box.append(x);
    document.body.append(box);
  }

  /* ═════════ Start: only staff with a second factor (ADM-1) ═════════ */
  CS.start();
  document.title = CS.t('docTitle') + ' · CallSliven';
  CS.requireUser().then(async ctx => {
    if (!ctx) return;
    const role = ctx.profile && ctx.profile.role;
    if (role !== 'admin' && role !== 'super_admin') { $('#denied').hidden = false; $('#refresh').hidden = true; return; }
    const { data:aal } = await ctx.sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!aal || aal.currentLevel !== 'aal2') {
      // has a factor → enter the code on the log-in page; no factor yet → set it up
      location.href = aal && aal.nextLevel === 'aal2' ? 'auth.html?next=admin.html#login' : 'mfa-setup.html';
      return;
    }
    sb = ctx.sb;
    if (!await checkSession()) return;
    setInterval(sessionTick, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sessionTick(); });     // after the computer was asleep
    if (role === 'super_admin' && window.CS_SUPER) {
      SUPER = window.CS_SUPER;
      document.body.classList.add('has-tabs');
      $('#tabs').hidden = false;
      SUPER.init({ sb, me:ctx.user.id,
        // the switches in "Изпращане" also change what the send form in "Сигнали" says
        onSending:() => Promise.all([loadSettings(), loadInstitutions()]) });
    }
    $('#panel').hidden = false;
    if (SUPER && /^#(accounts|sending|log)\b/.test(location.hash)) route();      // a link to such a tab does not wait for the reports
    const [c, s] = await Promise.all([
      sb.from('categories').select('id, name, sort_order').order('sort_order').order('name'),
      sb.from('subcategories').select('id, category_id, name, sort_order').order('sort_order').order('name'),
      loadInstitutions(), loadSettings()
    ]);
    cats = c.data || []; subs = s.data || [];
    renderTiles(); renderFilters();
    await Promise.all([loadCounts(), loadList(true)]);
    if (!routed) route();
    setInterval(() => { if (!document.hidden) loadCounts(); }, 60000);   // the counters stay fresh while the page is open
  });
})();
