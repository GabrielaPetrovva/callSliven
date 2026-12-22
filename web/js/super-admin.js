/* CallSliven — the Super Admin tabs of the admin panel (admin.html): accounts and roles (SA-1), contacts with a reason (SA-3),
   sending switches (SA-2) and the log (Audit Log + system events).
   admin.js starts this file only for a Super Admin (window.CS_SUPER.init) and tells it which tab is open.
   The browser decides nothing about access: every function checks is_super_admin() (role + aal2) in the database,
   and every change needs a reason that goes into the Audit Log. Texts from the database go in with textContent (SEC-5).
   Email and phone are never listed: they come only from super_admin_get_contact, are kept in memory only
   while that account is open, and are gone after closing it, going to another tab or reloading the page.
   Each tab shows a short line: staff accounts, the sending state, log entries today. */
(() => {
  const { $ } = CS;

  /* The texts of these tabs only. They are kept apart from the ones in admin.js, because both use names like fReason. */
  const S = {
    cancel:'Отказ',
    // the short lines on the tabs
    vStaff:n => `${n} ${n === 1 ? 'служител' : 'служители'}`, vOn:'Включено', vOff:'Спряно', vDemo:'демо режим', vReal:(n, t) => `реално: ${n} от ${t}`,
    vToday:n => n === 1 ? '1 запис днес' : `${n} записа днес`, vTodayMany:n => `${n}+ записа днес`,
    // accounts
    fRole:'Роля',
    roleAll:'Всички роли', r_citizen:'Гражданин', r_admin:'Администратор', r_super_admin:'Super Admin',
    uStaff:'Служители', uResults:'Резултати', uFound:n => `${n} ${n === 1 ? 'акаунт' : 'акаунта'}`, uMany:'Показани са първите 100 — стесни търсенето.',
    uEmpty:'Няма акаунт по това търсене.', uEmptyStaff:'Няма служители.', eQuery:'Напиши поне 2 букви, точен имейл или номер на сигнал.',
    noName:'Без име', you:'Ти', inactive:'Деактивиран', restricted:d => `Ограничен до ${d}`, noMfa:'Без втори фактор', unconfirmed:'Непотвърден имейл',
    byReport:n => `Подател на сигнал №${n}`, byEmail:'Намерен по имейл',
    joined:'Регистриран', lastIn:'Последен вход', never:'Никога', reportsN:n => `${n} ${n === 1 ? 'сигнал' : 'сигнала'}`,
    fState:'Състояние', sActive:'Активен', sInactive:'Деактивиран', fMfa:'Втори фактор (TOTP)', mfaYes:'Настроен', mfaNo:'Не е настроен', mfaNotNeeded:'Не е нужен',
    fEmailOk:'Имейл', emailYes:'Потвърден', emailNo:'Не е потвърден', fReports:'Подадени сигнали', fRestricted:'Ограничен до',
    openReport:n => `Отвори сигнал №${n}`,
    boxNoMfa:'Няма настроен втори фактор. При следващия вход ще бъде пратен да го настрои; дотогава няма достъп до панела.',
    boxUnconfirmed:'Имейлът не е потвърден, затова човекът още не може да влезе.',
    boxSelf:'Това е твоят акаунт.',
    actions:'Действия', aRole:'Смени ролята', aDeactivate:'Деактивирай', aActivate:'Активирай', aContact:'Покажи имейл и телефон',
    fNewRole:'Нова роля', roleX_citizen:'Вижда и подава само собствените си сигнали.',
    roleX_admin:'Вижда всички сигнали и имената на подателите и действа по тях. Без имейли, телефони и настройки. Трябва да настрои втори фактор (TOTP) при първия вход.',
    roleX_super_admin:'Всичко на администратора, плюс роли, настройки за изпращане, контакти с причина и целия журнал. Трябва да има втори фактор.',
    fReason:'Причина', fReasonHint:'Задължително, поне 5 знака. Записва се в журнала заедно с твоето име.',
    fRoleNotice:'Човекът получава имейл, че ролята му е сменена.',
    fDeactX:'Акаунтът не се изтрива. Човекът не може да влиза в панела и да подава сигнали; ако е влязъл, излиза при следващото отваряне на сайта. Сигналите му остават.',
    fActX:'Акаунтът отново може да влиза със същата роля.',
    warnSelfRole:'Сменяш собствената си роля. Ако не си Super Admin, веднага губиш „Акаунти“, „Изпращане“ и „Журнал“.',
    warnSelfOff:'Деактивираш собствения си акаунт. Ще излезеш от сайта и няма да можеш да влезеш.',
    fContactX:'Имейлът и телефонът се показват само с причина. Причината и твоето име се записват в журнала, а другите Super Admin получават известие по имейл.',
    fContactReason:'Причина за достъпа', fContactHint:'Задължително, поне 10 знака. Например: „Уточнение на адреса по сигнал №123“.',
    saveRole:'Запази ролята', showContact:'Покажи',
    cEmail:'Имейл', cPhone:'Телефон', cNoPhone:'няма', cShownAt:t => `Показано в ${t}. Достъпът е записан в журнала. Данните изчезват, когато затвориш акаунта или отвориш друг таб.`, cHide:'Скрий',
    okRole:'Ролята е сменена', okOff:'Акаунтът е деактивиран', okOn:'Акаунтът е активиран',
    eSameRole:'Това вече е ролята на акаунта.', eShort:n => `Поне ${n} знака.`, eEmail:'Въведи валиден имейл.',
    // sending
    swOnT:'Изпращането е включено', swOnX:'Администраторите изпращат сигнали към институциите. Писмата тръгват от опашката всяка минута.',
    swOffT:'Всички изпращания са спрени', swOffX:n => `Новите сигнали не могат да се изпращат, а писмата в опашката (${n}) чакат. Тръгват сами, когато пуснеш изпращанията отново. Писмата до гражданите не се спират.`,
    swQueue:n => `В опашката в момента: ${n}.`, aPause:'Спри всички изпращания', aResume:'Пусни изпращанията',
    fPauseX:'Използвай го при грешка в писмата, проблем с имейл доставчика или съмнение за злоупотреба. Записва се в журнала.',
    fResumeX:'Писмата в опашката тръгват при следващото минаване (до минута).',
    demoT:'Демо имейл', demoNone:'Не е настроен', demoX:'Тук отиват писмата за институциите с изключено реално изпращане. Докато домейнът в Resend не е проверен, сложи имейла на Resend акаунта.',
    demoUsers:n => `${n} ${n === 1 ? 'институция получава' : 'институции получават'} писмата си тук.`, aDemo:'Смени', fDemoEmail:'Нов демо имейл',
    okPause:'Изпращанията са спрени', okResume:'Изпращанията са пуснати', okDemo:'Демо имейлът е сменен',
    instCount:(n, t) => `реално: ${n} от ${t}`,
    v_confirmed:'Потвърден контакт', v_partial:'Частично потвърден', v_not_found:'Непотвърден контакт',
    iReal:'Реално', iDemo:'Демо', iManual:'Без имейл — ръчно', iInactive:'Неактивна', iNoEmail:'Няма имейл — администраторът я уведомява ръчно.',
    iNeedVerify:'За реално изпращане контактът трябва да е потвърден (обновява се с миграция).',
    aRealOn:'Включи реално изпращане', aRealOff:'Изключи',
    fRealOnX:(n, e) => `Писмата за „${n}“ ще отиват на истинския ѝ имейл: ${e}. Увери се, че институцията знае за платформата и очаква писма от нея.`,
    fRealOffX:n => `Писмата за „${n}“ отново ще отиват на демо имейла.`,
    okRealOn:'Реалното изпращане е включено', okRealOff:'Реалното изпращане е изключено',
    // log
    fGroup:'Вид', gAll:'Всички действия', gReports:'Сигнали и изпращания', gUsers:'Акаунти и роли', gContacts:'Достъп до контакти', gSettings:'Настройки за изпращане', gSystem:'Системни събития',
    logHint:'Журналът се пази 12 месеца и не може да се променя или трие.', sysHint:'Системните събития се пазят 30 дни и не съдържат лични данни.',
    logEmpty:'Няма записи.', system:'Система', by:'от',
    'a_report.created':'Подаден сигнал', 'a_report.withdrawn':'Оттеглен от подателя', 'a_report.approved':'Одобрен подозрителен сигнал',
    'a_report.rejected':'Отхвърлен сигнал', 'a_report.status_changed':'Сменен статус', 'a_report.classification_changed':'Сменена класификация',
    'a_report.linked_duplicate':'Свързан като дубликат', 'a_report.sent':'Изпратен към институция', 'a_report.resent':'Изпратен отново',
    'a_dispatch.failed':'Неуспешна доставка', 'a_dispatch.forwarded_manually':'Отбелязан като препратен ръчно',
    'a_user.restricted':'Ограничен акаунт', 'a_user.role_changed':'Сменена роля или състояние', 'a_contact.accessed':'Прегледани имейл и телефон',
    'a_settings.changed':'Сменени настройки за изпращане', 'a_institution.real_send_changed':'Реално изпращане за институция', 'a_consent.accepted':'Прието ново съгласие с политиката',
    dFrom:(a, b) => `${a} → ${b}`, dAttempt:n => `опит ${n}`, dDays:n => n === 0 ? 'ограничението е свалено' : `за ${n} ${n === 1 ? 'ден' : 'дни'}`,
    dSuspicious:'скрит до преглед', dDemoChanged:'сменен демо имейл', dOn:'включено', dOff:'изключено', dActive:'активен', dInactive:'деактивиран',
    dSub:'подкатегория', dInst:'институция', dPrio:'приоритет', dMain:n => `към №${n}`, dWebhook:'по известие от доставчика',
    s_new:'Нов', s_sent:'Изпратен', s_in_progress:'В обработка', s_resolved:'Решен', s_closed:'Затворен', s_rejected:'Отхвърлен', s_withdrawn:'Оттеглен',
    p_critical:'Критичен', p_high:'Висок', p_medium:'Среден', p_low:'Нисък',
    rj_insufficient_info:'Недостатъчна информация', rj_out_of_scope:'Извън компетенциите на общината', rj_inappropriate:'Неприемливо съдържание', rj_spam:'Спам',
    l_info:'инфо', l_warning:'внимание', l_error:'грешка',
    // shared
    inIn:x => `след ${x}`, ago:x => `преди ${x}`, uMin:n => `${n} мин`, uH:n => `${n} ч`, uD:n => `${n} ${n === 1 ? 'ден' : 'дни'}`,
    eLoad:'Данните не се заредиха. Провери връзката и опитай пак.', eAction:'Действието не мина. Опитай отново.',
    e_not_super_admin:'Сесията без втори фактор е изтекла или нямаш права. Влез отново.',
    e_reason_required:'Напиши причина (поне 5 знака; за контакти — поне 10).', e_last_super_admin:'Това е последният активен Super Admin. Първо дай роля Super Admin на друг човек.',
    e_user_not_found:'Акаунтът вече не съществува.', e_invalid_query:'Напиши поне 2 букви, точен имейл или номер на сигнал.',
    e_contact_not_verified:'Институцията няма имейл или контактът ѝ не е потвърден.', e_invalid_institution:'Институцията не е намерена.',
    e_invalid_group:'Непознат вид записи.'
  };
  const T = key => key in S ? S[key] : CS.t(key);

  /* ═════════ Small helpers (same as admin.js) ═════════ */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const tr = (key, ...a) => { const v = T(key); return typeof v === 'function' ? v(...a) : (v === undefined ? key : v); };
  const has = key => T(key) !== undefined;
  const LOC = 'bg-BG';
  const fmt = iso => iso ? new Date(iso).toLocaleString(LOC, { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '—';
  const fmtDay = iso => iso ? new Date(iso).toLocaleDateString(LOC, { day:'numeric', month:'short', year:'numeric' }) : '—';
  const hhmm = d => d.toLocaleTimeString(LOC, { hour:'2-digit', minute:'2-digit' });
  function rel(iso) {
    const ms = new Date(iso) - Date.now(), a = Math.abs(ms);
    const x = a < 3600e3 ? tr('uMin', Math.max(1, Math.round(a / 60e3))) : a < 48 * 3600e3 ? tr('uH', Math.round(a / 3600e3)) : tr('uD', Math.round(a / 864e5));
    return ms >= 0 ? tr('inIn', x) : tr('ago', x);
  }
  const pill = (cls, text) => el('span', 'a-pill ' + cls, text);
  const fullName = u => [u.out_first_name, u.out_last_name].map(s => (s || '').trim()).filter(Boolean).join(' ');
  const isStaff = r => r === 'admin' || r === 'super_admin';
  const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;          // same rule as app_settings.demo_email in the database
  const errCode = (error, codes) => codes.find(c => ((error && error.message) || '').includes(c));
  const ACTION_ERRORS = ['not_super_admin', 'reason_required', 'last_super_admin', 'user_not_found', 'invalid_query',
    'contact_not_verified', 'invalid_institution', 'invalid_group'];

  let alertKey = null;
  function showAlert(key) { alertKey = key; $('#sa-alert .alert-text').textContent = T(key); $('#sa-alert').classList.add('show'); }
  function hideAlert() { alertKey = null; $('#sa-alert').classList.remove('show'); }
  let toastT;
  function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

  /* a small form: fields + error line + Cancel / Confirm. read() returns the job or throws a message key */
  function actForm({ parts, go, danger, read, run, onCancel }) {
    const form = el('form', 'act-form'); form.noValidate = true;
    parts.forEach(p => p && form.append(p));
    const err = el('p', 'act-err'); err.setAttribute('role', 'alert');
    const nav = el('div', 'act-nav');
    const no = el('button', 'btn btn-sm btn-ghost', T('cancel')); no.type = 'button';
    const yes = el('button', 'btn btn-sm ' + (danger ? 'btn-danger' : 'btn-accent')); yes.type = 'submit';
    yes.innerHTML = '<span class="spin" aria-hidden="true"></span>'; yes.append(el('span', null, go));
    no.addEventListener('click', onCancel);
    nav.append(no, yes); form.append(err, nav);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.classList.remove('show');
      let job;
      try { job = read(); }
      catch (k) { err.textContent = Array.isArray(k) ? tr(k[0], k[1]) : T(k); err.classList.add('show'); return; }
      yes.classList.add('loading'); yes.disabled = no.disabled = true;
      const msg = await run(job);
      yes.classList.remove('loading'); yes.disabled = no.disabled = false;
      if (msg) { err.textContent = msg; err.classList.add('show'); }
    });
    setTimeout(() => { const f = form.querySelector('textarea, input, .dd-btn'); f && f.focus({ preventScroll:true }); }, 30);
    return form;
  }
  function field(labelKey, control, hintKey) {
    const f = el('div', 'act-field');
    const l = el('label', 'act-label', T(labelKey));
    if (control.id) l.htmlFor = control.id;
    f.append(l, control);
    if (hintKey) f.append(el('p', 'act-hint', T(hintKey)));
    return f;
  }
  function textArea(id, max) { const t = el('textarea', 'input act-input'); t.id = id; t.maxLength = max; t.rows = 3; return t; }
  // calls a database function; returns null when it worked, or the message to show
  async function call(fn, args) {
    const { data, error } = await sb.rpc(fn, args);
    if (!error) return { data };
    console.warn('[CallSliven] ' + fn + ':', error);
    const code = errCode(error, ACTION_ERRORS);
    if (code === 'not_super_admin') showAlert('e_not_super_admin');
    return { msg:T(code ? 'e_' + code : 'eAction') };
  }

  /* ═════════ State ═════════ */
  let sb = null, me = null, tab = 'reports', onSending = null;

  /* ═════════ The short lines on the tabs ═════════
     staff: from the list without a search (super_admin_find_users gives the staff then);
     sending: from app_settings and institutions; log: entries since midnight, counted page by page (100 a page, up to 500). */
  const tv = { staff:null, sending:null, today:null, todayMore:false };
  function renderTabValues() {
    const set = (id, text) => { $('#' + id).textContent = text; };
    if (tv.staff !== null) set('val-accounts', tr('vStaff', tv.staff));
    if (tv.sending) {
      set('val-sending', T(tv.sending.on ? 'vOn' : 'vOff') + ' · ' + (tv.sending.real ? tr('vReal', tv.sending.real, tv.sending.total) : T('vDemo')));
      $('#tab-sending').classList.toggle('is-off', !tv.sending.on);
    }
    if (tv.today !== null) set('val-log', tv.todayMore ? tr('vTodayMany', tv.today) : tr('vToday', tv.today));
  }
  async function loadToday() {
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    let n = 0, before = null, more = false;
    for (let page = 0; page < 5; page++) {
      const { data, error } = await sb.rpc('super_admin_audit', { p_group:null, p_before_id:before, p_limit:100 });
      if (error) { console.warn('[CallSliven] log count:', error); return; }
      const rows = data || [];
      const today = rows.filter(r => new Date(r.out_created_at) >= midnight);
      n += today.length;
      if (rows.length < 100 || today.length < rows.length) { more = false; break; }
      before = rows[rows.length - 1].out_id; more = true;
    }
    tv.today = n; tv.todayMore = more;
    renderTabValues();
  }

  /* ═════════════════════ Accounts (SA-1, SA-3) ═════════════════════ */
  let uq = '', urole = '', users = [], uSeq = 0, uError = null;
  let sel = null;          // the open account (a row from super_admin_find_users)
  let uAct = null;         // open form: role | active | contact
  let contact = null;      // { id, email, phone, at } — memory only, for the open account

  const ddRole = CS.dropdown($('#dd-role'), { label:() => T('fRole'), value:'', isActive:v => !!v,
    onChange:v => { urole = v; loadUsers(); } });
  function renderRoleFilter() {
    ddRole.update([{ value:'', label:T('roleAll') }, ...['citizen', 'admin', 'super_admin'].map(r => ({ value:r, label:T('r_' + r) }))], urole);
  }

  async function loadUsers() {
    const my = ++uSeq;
    const q = uq.trim(), role = urole;
    // the database needs 2+ letters for a name; say so here instead of asking it
    if (q && !/^\d+$/.test(q) && !q.includes('@') && q.length < 2) { users = []; uError = 'eQuery'; $('#u-loading').hidden = true; renderUsers(); return; }
    $('#u-loading').hidden = false; $('#u-list').innerHTML = ''; $('#u-empty').hidden = true; $('#u-count').textContent = '';
    const { data, error } = await sb.rpc('super_admin_find_users', { p_query:q || null, p_role:role || null, p_limit:100 });
    if (!error && !q && !role) { tv.staff = (data || []).length; renderTabValues(); }    // without a search the list is the staff
    if (my !== uSeq) return;
    $('#u-loading').hidden = true;
    if (error) {
      console.warn('[CallSliven] super_admin_find_users:', error);
      const code = errCode(error, ['not_super_admin', 'invalid_query']);
      users = []; uError = code ? 'e_' + code : 'eLoad';
      if (code === 'not_super_admin') showAlert('e_not_super_admin');
    } else {
      users = data || []; uError = null;
      if (sel) { const fresh = users.find(u => u.out_id === sel.out_id); if (fresh) sel = fresh; renderUser(); }
    }
    renderUsers();
  }

  function userPills(u, box) {
    box.append(pill('ro-' + u.out_role, T('r_' + u.out_role)));
    if (u.out_id === me) box.append(pill('ro-you', T('you')));
    if (!u.out_active) box.append(pill('u-off', T('inactive')));
    if (u.out_restricted_until && new Date(u.out_restricted_until) > Date.now()) box.append(pill('late-warn', tr('restricted', fmtDay(u.out_restricted_until))));
    if (isStaff(u.out_role) && !u.out_has_mfa) box.append(pill('late-warn', T('noMfa')));
    if (!u.out_email_confirmed) box.append(pill('st-withdrawn', T('unconfirmed')));
  }

  function renderUsers() {
    const q = uq.trim();
    $('#u-list-h').textContent = T(!q && !urole ? 'uStaff' : 'uResults');
    const list = $('#u-list'); list.innerHTML = '';
    users.forEach(u => {
      const li = el('li', 'a-row' + (sel && sel.out_id === u.out_id ? ' selected' : '') + (u.out_active ? '' : ' off'));
      const b = el('button', 'a-row-link sa-user'); b.type = 'button';
      const ava = el('span', 'sa-ava', ((u.out_first_name || '').trim()[0] || '') + ((u.out_last_name || '').trim()[0] || '') || '?');
      const main = el('span', 'sa-user-main');
      const top = el('span', 'a-row-top');
      top.append(el('span', 'a-row-title' + (fullName(u) ? '' : ' none'), fullName(u) || T('noName')));
      userPills(u, top);
      const sub = [];
      if (u.out_match === 'report') sub.push(tr('byReport', q.replace(/\D/g, '')));
      if (u.out_match === 'email') sub.push(T('byEmail'));
      sub.push(T('joined') + ' ' + fmtDay(u.out_created_at));
      sub.push(T('lastIn') + ': ' + (u.out_last_sign_in_at ? rel(u.out_last_sign_in_at) : T('never').toLowerCase()));
      if (Number(u.out_report_count)) sub.push(tr('reportsN', Number(u.out_report_count)));
      main.append(top, el('span', 'a-row-sub', sub.join(' · ')));
      b.append(ava, main);
      b.addEventListener('click', () => openUser(u));
      li.append(b); list.append(li);
    });
    const n = users.length;
    $('#u-count').textContent = n ? tr('uFound', n) : '';
    const empty = $('#u-empty');
    empty.hidden = !!n || !$('#u-loading').hidden;
    empty.textContent = uError ? T(uError) : T(!q && !urole ? 'uEmptyStaff' : 'uEmpty');
    if (n >= 100) { empty.hidden = false; empty.textContent = T('uMany'); }
  }

  let qTimer;
  $('#u-q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { uq = e.target.value; loadUsers(); }, 400); });
  $('#u-form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(qTimer); uq = $('#u-q').value; loadUsers(); });

  function openUser(u) {
    if (!sel || sel.out_id !== u.out_id) { uAct = null; contact = null; }
    sel = u;
    $('#u-detail').hidden = false; $('#u-grid').classList.add('with-detail');
    if (tab === 'accounts') document.body.classList.add('detail-open');
    renderUser(); renderUsers();
    $('#u-detail').scrollTop = 0; $('#u-detail .detail-card').scrollTop = 0;
  }
  function closeUser() {
    sel = null; uAct = null; contact = null;      // the contacts are forgotten here
    $('#u-detail').hidden = true; $('#u-grid').classList.remove('with-detail');
    if (tab === 'accounts') document.body.classList.remove('detail-open');
    renderUsers();
  }
  $('#u-close').addEventListener('click', closeUser);
  addEventListener('keydown', e => { if (e.key === 'Escape' && sel && tab === 'accounts' && !document.querySelector('.dd.open')) closeUser(); });

  /* "Отвори акаунта" in a report: search by the report number (it finds the submitter) and open the account */
  async function openSubmitter(number) {
    clearTimeout(qTimer);
    uq = String(number); urole = ''; $('#u-q').value = uq;
    renderRoleFilter();
    if (sel) closeUser();
    await loadUsers();
    if (uq === String(number) && users.length === 1) openUser(users[0]);
  }

  const fact = (label, value, cls = '') => {
    const d = el('div', 'fact ' + cls);
    d.append(el('dt', null, label));
    const dd = el('dd'); if (value instanceof Node) dd.append(value); else dd.textContent = value; d.append(dd);
    return d;
  };

  function renderUser() {
    if (!sel) return;
    const u = sel, self = u.out_id === me;
    const body = $('#u-body'); body.innerHTML = '';

    const head = el('div', 'd-head sa-u-head');
    const ava = el('span', 'sa-ava big', ((u.out_first_name || '').trim()[0] || '') + ((u.out_last_name || '').trim()[0] || '') || '?');
    const txt = el('div');
    const h = el('h2', 'd-title' + (fullName(u) ? '' : ' none'), fullName(u) || T('noName')); h.id = 'u-d-title';
    const pills = el('div', 'd-pills'); userPills(u, pills);
    txt.append(h, pills); head.append(ava, txt); body.append(head);

    // contacts shown after a reason (SA-3)
    if (contact && contact.id === u.out_id) {
      const box = el('div', 'sa-contact');
      const dl = el('dl', 'facts');
      dl.append(fact(T('cEmail'), contact.email || '—'), fact(T('cPhone'), contact.phone || T('cNoPhone')));
      const foot = el('div', 'sa-contact-foot');
      foot.append(el('p', 'act-hint', tr('cShownAt', hhmm(contact.at))));
      const hide = el('button', 'btn btn-sm btn-ghost', T('cHide')); hide.type = 'button';
      hide.addEventListener('click', () => { contact = null; renderUser(); });
      foot.append(hide);
      box.append(dl, foot); body.append(box);
    }

    if (self) body.append(el('div', 'd-box sa-info', T('boxSelf')));
    if (isStaff(u.out_role) && !u.out_has_mfa) body.append(el('div', 'd-box sa-warn', T('boxNoMfa')));
    if (!u.out_email_confirmed) body.append(el('div', 'd-box sa-warn', T('boxUnconfirmed')));

    // actions (super-admin.css puts them in the dock at the bottom)
    const sec = el('section', 'd-actions');
    sec.append(el('h3', 'd-h', T('actions')));
    const bar = el('div', 'act-bar');
    const ACTS = [
      ['role', 'aRole', 'btn-soft'],
      ['active', u.out_active ? 'aDeactivate' : 'aActivate', u.out_active ? 'btn-danger-soft' : 'btn-soft'],
      ['contact', 'aContact', 'btn-soft']
    ];
    ACTS.forEach(([k, key, cls]) => {
      if (k === 'contact' && contact && contact.id === u.out_id) return;
      const b = el('button', 'btn btn-sm ' + cls + (uAct === k ? ' on' : ''), T(key));
      b.type = 'button'; b.setAttribute('aria-expanded', uAct === k);
      b.addEventListener('click', () => { uAct = uAct === k ? null : k; renderUser(); });
      bar.append(b);
    });
    sec.append(bar);
    if (uAct) sec.append(userForm(uAct, u, self));
    body.append(sec);

    // facts
    const fs = el('section', 'd-sec');
    const dl = el('dl', 'facts');
    dl.append(fact(T('fRole'), T('r_' + u.out_role)));
    dl.append(fact(T('fState'), T(u.out_active ? 'sActive' : 'sInactive'), u.out_active ? '' : 'bad'));
    dl.append(fact(T('joined'), fmt(u.out_created_at)));
    dl.append(fact(T('lastIn'), u.out_last_sign_in_at ? fmt(u.out_last_sign_in_at) + ' · ' + rel(u.out_last_sign_in_at) : T('never')));
    dl.append(fact(T('fMfa'), T(u.out_has_mfa ? 'mfaYes' : isStaff(u.out_role) ? 'mfaNo' : 'mfaNotNeeded'), isStaff(u.out_role) && !u.out_has_mfa ? 'warn' : ''));
    dl.append(fact(T('fEmailOk'), T(u.out_email_confirmed ? 'emailYes' : 'emailNo'), u.out_email_confirmed ? '' : 'warn'));
    dl.append(fact(T('fReports'), String(Number(u.out_report_count) || 0)));
    if (u.out_restricted_until && new Date(u.out_restricted_until) > Date.now()) dl.append(fact(T('fRestricted'), fmt(u.out_restricted_until), 'warn'));
    fs.append(dl);
    if (u.out_match === 'report' && /^\d+$/.test(uq.trim())) {
      const a = el('a', 'link', tr('openReport', uq.trim()) + ' →'); a.href = '#n=' + uq.trim();
      const p = el('p', 'sa-link'); p.append(a); fs.append(p);
    }
    body.append(fs);
  }

  function userForm(kind, u, self) {
    const cancel = () => { uAct = null; renderUser(); };
    if (kind === 'role') {
      const roles = ['citizen', 'admin', 'super_admin'];
      const box = el('div');
      const desc = el('p', 'act-hint sa-role-x');
      const warn = el('p', 'act-warn soft'); warn.hidden = true;
      const setRole = r => {
        desc.textContent = T('roleX_' + r);
        warn.textContent = T('warnSelfRole'); warn.hidden = !(self && r !== 'super_admin');
      };
      const dd = CS.dropdown(box, { label:() => T('fNewRole'), value:u.out_role, onChange:setRole });
      dd.update(roles.map(r => ({ value:r, label:T('r_' + r) })), u.out_role);
      setRole(u.out_role);
      const f1 = field('fNewRole', box); f1.append(desc);
      const reason = textArea('sa-reason', 500);
      return actForm({
        parts:[f1, warn, field('fReason', reason, 'fReasonHint'), el('p', 'act-text', T('fRoleNotice'))],
        go:T('saveRole'), onCancel:cancel,
        read:() => {
          if (dd.value === u.out_role) throw 'eSameRole';
          if (reason.value.trim().length < 5) throw ['eShort', 5];
          return { p_user_id:u.out_id, p_role:dd.value, p_active:u.out_active, p_reason:reason.value.trim() };
        },
        run:async args => {
          const r = await call('super_admin_set_role', args);
          if (r.msg) return r.msg;
          toast(T('okRole'));
          if (self && args.p_role !== 'super_admin') { location.href = 'admin.html'; return null; }     // reloads: the tabs are gone
          sel = { ...u, out_role:args.p_role }; uAct = null; renderUser(); loadUsers(); afterChange();
          return null;
        }
      });
    }
    if (kind === 'active') {
      const off = u.out_active;
      const reason = textArea('sa-reason', 500);
      const warn = self && off ? el('p', 'act-warn', T('warnSelfOff')) : null;
      return actForm({
        parts:[el('p', 'act-text', T(off ? 'fDeactX' : 'fActX')), warn, field('fReason', reason, 'fReasonHint')],
        go:T(off ? 'aDeactivate' : 'aActivate'), danger:off, onCancel:cancel,
        read:() => {
          if (reason.value.trim().length < 5) throw ['eShort', 5];
          return { p_user_id:u.out_id, p_role:u.out_role, p_active:!off, p_reason:reason.value.trim() };
        },
        run:async args => {
          const r = await call('super_admin_set_role', args);
          if (r.msg) return r.msg;
          toast(T(off ? 'okOff' : 'okOn'));
          if (self && off) { CS.logout(); return null; }
          sel = { ...u, out_active:!off }; uAct = null; renderUser(); loadUsers(); afterChange();
          return null;
        }
      });
    }
    // contact (SA-3): the reason goes into the Audit Log before the answer
    const reason = textArea('sa-reason', 500);
    return actForm({
      parts:[el('p', 'act-text', T('fContactX')), field('fContactReason', reason, 'fContactHint')],
      go:T('showContact'), onCancel:cancel,
      read:() => {
        if (reason.value.trim().length < 10) throw ['eShort', 10];
        return { p_user_id:u.out_id, p_reason:reason.value.trim() };
      },
      run:async args => {
        const r = await call('super_admin_get_contact', args);
        if (r.msg) return r.msg;
        afterChange();
        // the person may have closed the account or left the tab while the answer was on its way: then it is not kept
        if (tab !== 'accounts' || !sel || sel.out_id !== u.out_id) return null;
        const row = Array.isArray(r.data) ? r.data[0] : r.data;
        contact = { id:u.out_id, email:row && row.out_email, phone:row && row.out_phone, at:new Date() };
        uAct = null; renderUser();
        return null;
      }
    });
  }

  /* ═════════════════════ Sending (SA-2) ═════════════════════ */
  let settings = null, insts = [], queued = 0, sAct = null, instAct = null, sSeq = 0;

  async function loadSending() {
    const my = ++sSeq;
    const [s, i, q] = await Promise.all([
      sb.from('app_settings').select('sending_enabled, demo_email, updated_at').maybeSingle(),
      sb.from('institutions').select('id, name, email, real_send, active, verification_status').order('name'),
      sb.from('report_dispatches').select('id', { count:'exact', head:true }).in('status', ['queued', 'sending'])
    ]);
    if (my !== sSeq) return;
    if (s.error || i.error) { console.warn('[CallSliven] sending:', s.error || i.error); showAlert('eLoad'); return; }
    settings = s.data; insts = i.data || []; queued = q.error ? 0 : (q.count || 0);
    renderSending();
  }
  // after a change here the send form in "Сигнали" must know it too
  async function sendingChanged() { await loadSending(); if (onSending) onSending(); afterChange(); }

  function renderSending() {
    if (!settings) return;
    const on = settings.sending_enabled !== false;
    $('#flag-paused').hidden = on;
    const active = insts.filter(x => x.active);
    tv.sending = { on, real:active.filter(x => x.real_send).length, total:active.length };
    renderTabValues();

    // the big switch
    const sw = $('#switch-card'); sw.innerHTML = ''; sw.className = 'sa-card sa-switch ' + (on ? 'is-on' : 'is-off');
    const top = el('div', 'sa-card-top');
    const dot = el('span', 'sa-state-dot'); dot.setAttribute('aria-hidden', 'true');
    top.append(dot, el('h3', null, T(on ? 'swOnT' : 'swOffT')));
    sw.append(top, el('p', 'sa-card-x', on ? T('swOnX') + (queued ? ' ' + tr('swQueue', queued) : '') : tr('swOffX', queued)));
    const b = el('button', 'btn btn-sm ' + (on ? 'btn-danger-soft' : 'btn-accent') + (sAct === 'switch' ? ' on' : ''), T(on ? 'aPause' : 'aResume'));
    b.type = 'button'; b.setAttribute('aria-expanded', sAct === 'switch');
    b.addEventListener('click', () => { sAct = sAct === 'switch' ? null : 'switch'; renderSending(); });
    if (sAct !== 'switch') sw.append(b);
    if (sAct === 'switch') {
      const reason = textArea('sa-sw-reason', 500);
      sw.append(actForm({
        parts:[el('p', 'act-text', T(on ? 'fPauseX' : 'fResumeX')), field('fReason', reason, 'fReasonHint')],
        go:T(on ? 'aPause' : 'aResume'), danger:on, onCancel:() => { sAct = null; renderSending(); },
        read:() => {
          if (reason.value.trim().length < 5) throw ['eShort', 5];
          return { p_demo_email:settings.demo_email, p_sending_enabled:!on, p_reason:reason.value.trim() };
        },
        run:async args => {
          const r = await call('super_admin_update_settings', args);
          if (r.msg) return r.msg;
          toast(T(on ? 'okPause' : 'okResume')); sAct = null; await sendingChanged();
          return null;
        }
      }));
    }

    // demo email
    const dc = $('#demo-card'); dc.innerHTML = ''; dc.className = 'sa-card sa-demo';
    const usersOfDemo = insts.filter(x => x.active && x.email && !x.real_send).length;
    const dTop = el('div', 'sa-card-top');
    dTop.append(el('h3', null, T('demoT')));
    dc.append(dTop);
    dc.append(el('p', 'sa-demo-mail' + (settings.demo_email ? '' : ' none'), settings.demo_email || T('demoNone')));
    dc.append(el('p', 'sa-card-x', T('demoX') + ' ' + tr('demoUsers', usersOfDemo)));
    if (sAct !== 'demo') {
      const db = el('button', 'btn btn-sm btn-soft', T('aDemo')); db.type = 'button';
      db.addEventListener('click', () => { sAct = 'demo'; renderSending(); });
      dc.append(db);
    } else {
      const input = el('input', 'input act-input'); input.id = 'sa-demo'; input.type = 'email'; input.maxLength = 254; input.autocomplete = 'off';
      input.value = settings.demo_email || '';
      const reason = textArea('sa-demo-reason', 500);
      dc.append(actForm({
        parts:[field('fDemoEmail', input), field('fReason', reason, 'fReasonHint')],
        go:T('aDemo'), onCancel:() => { sAct = null; renderSending(); },
        read:() => {
          const v = input.value.trim();
          if (!EMAIL_RE.test(v)) throw 'eEmail';
          if (reason.value.trim().length < 5) throw ['eShort', 5];
          return { p_demo_email:v, p_sending_enabled:settings.sending_enabled !== false, p_reason:reason.value.trim() };
        },
        run:async args => {
          const r = await call('super_admin_update_settings', args);
          if (r.msg) return r.msg;
          toast(T('okDemo')); sAct = null; await sendingChanged();
          return null;
        }
      }));
    }

    // institutions
    const list = $('#inst-list'); list.innerHTML = '';
    const sorted = [...insts].sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name, 'bg'));
    sorted.forEach(x => {
      const li = el('li', 'a-row sa-inst-row' + (x.active ? '' : ' off') + (x.real_send ? ' real' : ''));
      const card = el('div', 'a-row-link');
      const line = el('div', 'sa-inst-line');
      const main = el('div', 'sa-inst-main');
      const top = el('span', 'a-row-top');
      top.append(el('span', 'a-row-title', x.name));
      if (!x.active) top.append(pill('st-withdrawn', T('iInactive')));
      else if (!x.email) top.append(pill('d-manual', T('iManual')));
      else top.append(pill(x.real_send ? 'd-delivered' : 'd-demo', T(x.real_send ? 'iReal' : 'iDemo')));
      top.append(pill('v-' + x.verification_status, T('v_' + x.verification_status)));
      const eligible = !!x.email && x.verification_status === 'confirmed';
      const sub = !x.email ? T('iNoEmail') : x.email + (!x.real_send && !eligible ? ' · ' + T('iNeedVerify') : '');
      main.append(top, el('span', 'a-row-sub', sub));
      line.append(main);
      // the switch: off is always possible; on only with an email and a confirmed contact (the database checks again)
      if (x.active && (x.real_send || eligible) && instAct !== x.id) {
        const tb = el('button', 'btn btn-sm ' + (x.real_send ? 'btn-soft' : 'btn-accent'), T(x.real_send ? 'aRealOff' : 'aRealOn'));
        tb.type = 'button';
        tb.addEventListener('click', () => { instAct = x.id; renderSending(); });
        line.append(tb);
      }
      card.append(line);
      if (instAct === x.id) {
        const turnOn = !x.real_send;
        const reason = textArea('sa-inst-reason', 500);
        card.append(actForm({
          parts:[el('p', 'act-text', turnOn ? tr('fRealOnX', x.name, x.email) : tr('fRealOffX', x.name)), field('fReason', reason, 'fReasonHint')],
          go:T(turnOn ? 'aRealOn' : 'aRealOff'), onCancel:() => { instAct = null; renderSending(); },
          read:() => {
            if (reason.value.trim().length < 5) throw ['eShort', 5];
            return { p_institution_id:x.id, p_enabled:turnOn, p_reason:reason.value.trim() };
          },
          run:async args => {
            const r = await call('super_admin_set_real_send', args);
            if (r.msg) return r.msg;
            toast(T(turnOn ? 'okRealOn' : 'okRealOff')); instAct = null; await sendingChanged();
            return null;
          }
        }));
      }
      li.append(card); list.append(li);
    });
    $('#inst-count').textContent = tr('instCount', tv.sending.real, tv.sending.total);
  }
  // a change shows up in the log at once, and in the "today" number on the Log tab
  function afterChange() { if (logLoaded) loadLog(true); loadToday(); }

  /* ═════════════════════ Log ═════════════════════ */
  const PAGE = 50;
  let group = '', logRows = [], logLoaded = false, logSeq = 0, logDone = false;
  const ddGroup = CS.dropdown($('#dd-group'), { label:() => T('fGroup'), value:'', isActive:v => !!v,
    onChange:v => { group = v; loadLog(true); } });
  function renderGroupFilter() {
    ddGroup.update([['', 'gAll'], ['reports', 'gReports'], ['users', 'gUsers'], ['contacts', 'gContacts'], ['settings', 'gSettings'], ['system', 'gSystem']]
      .map(([v, k]) => ({ value:v, label:T(k) })), group);
  }

  async function loadLog(reset) {
    const my = ++logSeq;
    logLoaded = true;
    if (reset) { logRows = []; logDone = false; $('#log-list').innerHTML = ''; $('#log-loading').hidden = false; $('#log-empty').hidden = true; $('#log-more').hidden = true; }
    const before = logRows.length ? logRows[logRows.length - 1].id : null;
    let rows = [], error = null;
    if (group === 'system') {
      let q = sb.from('system_events').select('id, created_at, source, level, message').order('id', { ascending:false }).limit(PAGE);
      if (before) q = q.lt('id', before);
      const r = await q; error = r.error;
      rows = (r.data || []).map(x => ({ kind:'system', id:x.id, at:x.created_at, ...x }));
    } else {
      const r = await sb.rpc('super_admin_audit', { p_group:group || null, p_before_id:before, p_limit:PAGE });
      error = r.error;
      rows = (r.data || []).map(x => ({ kind:'audit', id:x.out_id, at:x.out_created_at, ...x }));
    }
    if (my !== logSeq) return;
    $('#log-loading').hidden = true;
    $('#log-more').classList.remove('loading'); $('#log-more').disabled = false;
    if (error) {
      console.warn('[CallSliven] log:', error);
      if (errCode(error, ['not_super_admin'])) showAlert('e_not_super_admin'); else showAlert('eLoad');
      return;
    }
    if (alertKey === 'eLoad') hideAlert();
    logRows = logRows.concat(rows);
    logDone = rows.length < PAGE;
    renderLog();
  }
  $('#log-more').addEventListener('click', () => { $('#log-more').classList.add('loading'); $('#log-more').disabled = true; loadLog(false); });

  const st = s => has('s_' + s) ? T('s_' + s) : s;
  const ro = r => r ? T('r_' + r) : '—';
  const from = (o, f) => o && typeof o === 'object' ? tr('dFrom', f(o.from), f(o.to)) : '';
  // a short human line for what changed; details hold no personal data (008)
  function describe(r) {
    const d = r.out_details || {};
    switch (r.out_action) {
      case 'report.created': return d.needs_review ? T('dSuspicious') : '';
      case 'report.status_changed': return tr('dFrom', st(d.from), st(d.to));
      case 'report.rejected': return d.reason ? tr('rj_' + d.reason) : '';
      case 'report.classification_changed': {
        const parts = [];
        if (d.subcategory && d.subcategory.from !== d.subcategory.to) parts.push(T('dSub'));
        if (d.institution && d.institution.from !== d.institution.to) parts.push(T('dInst'));
        if (d.priority && d.priority.from !== d.priority.to) parts.push(T('dPrio') + ' ' + from(d.priority, p => T('p_' + p)));
        return parts.join(', ');
      }
      case 'report.linked_duplicate': return d.main_number ? tr('dMain', d.main_number) : '';
      case 'report.sent': case 'report.resent': return d.attempt ? tr('dAttempt', d.attempt) : '';
      case 'dispatch.failed': return [d.attempt ? tr('dAttempt', d.attempt) : '', d.via === 'webhook' ? T('dWebhook') : ''].filter(Boolean).join(', ');
      case 'user.restricted': return d.days != null ? tr('dDays', Number(d.days)) : '';
      case 'user.role_changed': {
        const parts = [];
        if (d.role && d.role.from !== d.role.to) parts.push(from(d.role, ro));
        if (d.active && d.active.from !== d.active.to) parts.push(from(d.active, a => T(a ? 'dActive' : 'dInactive')));
        return parts.join(', ');
      }
      case 'settings.changed': {
        const parts = [];
        if (d.sending_enabled && d.sending_enabled.from !== d.sending_enabled.to) parts.push(from(d.sending_enabled, v => T(v ? 'dOn' : 'dOff')));
        if (d.demo_email_changed) parts.push(T('dDemoChanged'));
        return parts.join(', ');
      }
      case 'institution.real_send_changed': return from(d, v => T(v ? 'dOn' : 'dOff'));
      case 'consent.accepted': return d.version ? T('cVersion') + ' ' + d.version : '';
      default: return '';
    }
  }
  const KIND = a => a.startsWith('contact.') ? 'k-contact' : a.startsWith('user.') ? 'k-user' : a.startsWith('settings.') || a.startsWith('institution.') ? 'k-settings' : a.startsWith('dispatch.failed') ? 'k-bad' : '';

  function renderLog() {
    const list = $('#log-list'); list.innerHTML = '';
    $('#log-hint').textContent = T(group === 'system' ? 'sysHint' : 'logHint');
    logRows.forEach(r => {
      const li = el('li', 'sa-log-row');
      const time = el('time', 'sa-log-time', fmt(r.at)); time.dateTime = r.at;
      const main = el('div', 'sa-log-main');
      if (r.kind === 'system') {
        li.classList.add('lv-' + r.level);
        const top = el('div', 'sa-log-top');
        top.append(pill('lv-' + r.level, T('l_' + r.level)), el('b', null, r.source));
        main.append(top, el('p', 'sa-log-msg', r.message));
      } else {
        const k = KIND(r.out_action); if (k) li.classList.add(k);
        const top = el('div', 'sa-log-top');
        top.append(el('b', null, has('a_' + r.out_action) ? T('a_' + r.out_action) : r.out_action));
        if (r.out_report_number) { const a = el('a', 'link', '№' + r.out_report_number); a.href = '#n=' + r.out_report_number; top.append(a); }
        if (r.out_entity_name) top.append(el('span', 'sa-log-target', r.out_entity_name));
        const what = describe(r);
        if (what) top.append(el('span', 'sa-log-what', what));
        main.append(top);
        const who = el('p', 'sa-log-who');
        who.textContent = r.out_actor_name || r.out_actor_role
          ? T('by') + ' ' + (r.out_actor_name || T('noName')) + (r.out_actor_role ? ' · ' + ro(r.out_actor_role) : '')
          : T('system');
        main.append(who);
        if (r.out_reason) main.append(el('p', 'sa-log-reason', '„' + r.out_reason + '“'));
      }
      li.append(time, main); list.append(li);
    });
    $('#log-empty').hidden = !!logRows.length || !$('#log-loading').hidden;
    $('#log-empty').textContent = T('logEmpty');
    $('#log-more').hidden = logDone || !logRows.length;
  }

  /* ═════════ What admin.js uses ═════════ */
  window.CS_SUPER = {
    // once, after admin.js has checked the role and the second factor
    init(ctx) {
      sb = ctx.sb; me = ctx.me; onSending = ctx.onSending || null;
      renderRoleFilter(); renderGroupFilter();
      loadSending(); loadUsers(); loadToday();        // also fills the short lines on the tabs
    },
    // a tab was opened ('reports' = none of these)
    show(t) {
      const was = tab; tab = t;
      if (was === 'accounts' && t !== 'accounts' && contact) { contact = null; renderUser(); }     // email and phone don't outlive the tab
      if (t === 'sending' && !sAct && instAct === null) loadSending();                             // an open form keeps what is typed
      if (t === 'log' && !logLoaded) loadLog(true);
    },
    detailOpen: t => t === 'accounts' && !!sel,
    openSubmitter,
    refresh: t => Promise.all([t === 'accounts' ? loadUsers() : t === 'sending' ? loadSending() : loadLog(true), loadToday()]),
    afterChange
  };
})();
