/* CallSliven — my reports (MY-1…4), glass style.
   MY-1 list with status and "changed since your last visit"   MY-2 withdraw while no administrator has acted (withdraw_report)
   MY-3 reason for rejection                                    MY-4 timeline of the main report when mine is a duplicate
   All reads go through RLS: report_private (own rows), reports and report_events of reports I can see.
   Computer: the open report is shown on the right. Phone: it opens inside its own card. */
(() => {
  const { $, $$ } = CS;
  const mq = matchMedia('(max-width:860px)');                  // same width as the phone layout in mine.css
  const phone = () => mq.matches;

  CS.addStrings({
    bg: {
      mTitle:'Моите сигнали', lead:n => n ? `${n} ${n === 1 ? 'сигнал' : 'сигнала'}` : '',
      fAll:'Всички', fOpen:'Активни', fDone:'Приключени', ctaSubmit:'Подай сигнал',
      s_new:'Нов', s_sent:'Изпратен', s_in_progress:'В обработка', s_resolved:'Решен', s_closed:'Затворен', s_rejected:'Отхвърлен', s_withdrawn:'Оттеглен', s_review:'Чака проверка',
      changed:'Има промяна', submitted:'Подаден', updated:'Последна промяна', place:'Място (вижда го само ти)',
      timeline:'Хронология', review:'Чака проверка от администратор', reviewX:'Още не е публичен, защото текстът съдържа лични данни или линк. След проверката ще се появи на картата.',
      rejectT:'Причина за отхвърляне', r_insufficient_info:'Недостатъчна информация', r_out_of_scope:'Извън компетенциите на общината', r_inappropriate:'Неприемливо съдържание', r_spam:'Спам',
      dupT:n => `Свързан със сигнал №${n}`, dupX:'Същият проблем вече е подаден. Следи хронологията на основния сигнал:',
      onMap:'Виж на картата', withdraw:'Оттегли сигнала', withdrawQ:'Сигурен ли си? Оттегленият сигнал не може да се върне.', yes:'Да, оттегли', no:'Отказ',
      withdrawn:'Сигналът е оттеглен', eWithdraw:'Сигналът вече не може да бъде оттеглен, защото администратор е започнал работа по него.',
      eLoad:'Сигналите не се заредиха. Презареди страницата.', eNetwork:'Няма връзка със сървъра. Опитай отново.',
      emptyT:'Още нямаш сигнали', emptyX:'Видиш ли проблем в града, подай сигнал. Тук ще следиш какво се случва с него.',
      emptyFT:'Няма сигнали тук', emptyFX:'Опитай другия раздел.', close:'Затвори', docTitle:'Моите сигнали'
    },
    en: {
      mTitle:'My reports', lead:n => n ? `${n} ${n === 1 ? 'report' : 'reports'}` : '',
      fAll:'All', fOpen:'Active', fDone:'Closed', ctaSubmit:'Submit a report',
      s_new:'New', s_sent:'Sent', s_in_progress:'In progress', s_resolved:'Resolved', s_closed:'Closed', s_rejected:'Rejected', s_withdrawn:'Withdrawn', s_review:'Awaiting review',
      changed:'Updated', submitted:'Submitted', updated:'Last change', place:'Place (only you see it)',
      timeline:'Timeline', review:'Awaiting review by an administrator', reviewX:"Not public yet, because the text contains personal data or a link. After the review it will appear on the map.",
      rejectT:'Reason for rejection', r_insufficient_info:'Not enough information', r_out_of_scope:"Outside the municipality's competence", r_inappropriate:'Inappropriate content', r_spam:'Spam',
      dupT:n => `Linked to report #${n}`, dupX:'The same problem was already reported. Follow the main report:',
      onMap:'Show on the map', withdraw:'Withdraw report', withdrawQ:"Are you sure? A withdrawn report can't be restored.", yes:'Yes, withdraw', no:'Cancel',
      withdrawn:'Report withdrawn', eWithdraw:'This report can no longer be withdrawn, because an administrator has started working on it.',
      eLoad:"Your reports didn't load. Reload the page.", eNetwork:'No connection to the server. Try again.',
      emptyT:'No reports yet', emptyX:"See a problem in the city? Submit a report and follow what happens to it here.",
      emptyFT:'Nothing here', emptyFX:'Try the other tab.', close:'Close', docTitle:'My reports'
    }
  });

  const OPEN = ['new', 'sent', 'in_progress'];
  const PUBLIC = ['new', 'sent', 'in_progress', 'resolved', 'closed'];
  // the public colours (PUB.COLORS) plus the statuses only the author sees
  const COLORS = { ...PUB.COLORS, rejected:'#B4473C', withdrawn:'#5B605D', review:'#7A6AA8' };
  let ctx = null, items = [], filter = 'all', seenBefore = 0, openId = null, confirming = false;

  const fmt = iso => {
    const d = new Date(iso);
    return d.toLocaleDateString(CS.lang === 'bg' ? 'bg-BG' : 'en-GB', { day:'numeric', month:'long', year:'numeric' }) + ', ' +
           d.toLocaleTimeString(CS.lang === 'bg' ? 'bg-BG' : 'en-GB', { hour:'2-digit', minute:'2-digit' });
  };
  // short form for the list: "today, 09:12" / "yesterday" / "2 Dec"
  const short = iso => {
    const d = new Date(iso), now = new Date(), loc = CS.lang === 'bg' ? 'bg-BG' : 'en-GB';
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 864e5);
    if (diff === 0) return (CS.lang === 'bg' ? 'днес, ' : 'today, ') + d.toLocaleTimeString(loc, { hour:'2-digit', minute:'2-digit' });
    if (diff === 1) return CS.lang === 'bg' ? 'вчера' : 'yesterday';
    return d.toLocaleDateString(loc, { day:'numeric', month:'short', ...(d.getFullYear() !== now.getFullYear() ? { year:'numeric' } : {}) });
  };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pill = (status, review) => {
    const k = review ? 'review' : status;
    const s = el('span', 'mr-pill', CS.t('s_' + k) || k);
    s.style.setProperty('--c', COLORS[k] || COLORS.new);
    return s;
  };
  const ICON = {
    pin:'<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    chev:'<path d="m6 9 6 6 6-6"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>'
  };
  const svg = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  let alertKey = null;
  function showAlert(k) { alertKey = k; $('#alert .alert-text').textContent = CS.t(k); $('#alert').classList.add('show'); }
  let toastT;
  function toast(k) { const t = $('#toast'); t.textContent = CS.t(k); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

  /* ═════════ Load ═════════ */
  async function load() {
    const sb = ctx.sb, uid = ctx.user.id;
    // own rows only: staff could read everyone's through RLS, so the filter is explicit
    const priv = await sb.from('report_private')
      .select('report_id, original_title, original_description, exact_address, reject_reason, reject_note, created_at')
      .eq('user_id', uid).order('created_at', { ascending:false }).limit(200);
    if (priv.error) throw priv.error;
    if (!priv.data.length) return [];
    const ids = priv.data.map(p => p.report_id);
    const rep = await sb.from('reports').select('id, number, status, needs_review, duplicate_of, subcategory_id, public_address, updated_at').in('id', ids);
    if (rep.error) throw rep.error;
    const dupIds = [...new Set(rep.data.map(r => r.duplicate_of).filter(Boolean))];
    const [masters, events, subs, cats] = await Promise.all([
      dupIds.length ? sb.from('reports').select('id, number, status').in('id', dupIds) : { data:[] },
      sb.from('report_events').select('report_id, status, note, created_at').in('report_id', [...ids, ...dupIds]).order('created_at'),
      sb.from('subcategories').select('id, category_id, name'),
      sb.from('categories').select('id, name')
    ]);
    const byId = Object.fromEntries(rep.data.map(r => [r.id, r]));
    const ev = {};
    (events.data || []).forEach(e => (ev[e.report_id] = ev[e.report_id] || []).push(e));
    const sub = Object.fromEntries((subs.data || []).map(s => [s.id, s]));
    const cat = Object.fromEntries((cats.data || []).map(c => [c.id, c]));
    const master = Object.fromEntries((masters.data || []).map(m => [m.id, m]));
    return priv.data.filter(p => byId[p.report_id]).map(p => {
      const r = byId[p.report_id], s = sub[r.subcategory_id];
      const evs = ev[r.id] || [];
      const last = evs.length ? evs[evs.length - 1].created_at : p.created_at;
      const m = r.duplicate_of ? master[r.duplicate_of] : null;
      const mLast = m && ev[m.id] && ev[m.id].length ? ev[m.id][ev[m.id].length - 1].created_at : null;
      const lastChange = [last, mLast].filter(Boolean).sort().pop();
      return {
        id:r.id, number:r.number, status:r.status, review:r.needs_review && r.status === 'new',
        title:p.original_title, desc:p.original_description, address:p.exact_address || r.public_address,
        // names as in the database (Bulgarian); translated when shown, so a language change needs no reload
        cat:s && cat[s.category_id] ? cat[s.category_id].name : '', sub:s ? s.name : '',
        created:p.created_at, lastChange, events:evs,
        reject:r.status === 'rejected' ? { reason:p.reject_reason, note:p.reject_note } : null,
        master:m ? { number:m.number, status:m.status, events:ev[m.id] || [] } : null,
        // a status change after the report was made, and after this browser last opened the page
        changed:!!seenBefore && new Date(lastChange).getTime() > seenBefore && new Date(lastChange) - new Date(p.created_at) > 2000
      };
    });
  }

  /* ═════════ Render ═════════ */
  const catLine = it => [...new Set([CS.catName(it.cat), CS.subName(it.sub)].filter(Boolean))].join(' · ');
  const shownItems = () => items.filter(i => filter === 'all' || (filter === 'open') === OPEN.includes(i.status));

  function render() {
    const counts = { all:items.length, open:items.filter(i => OPEN.includes(i.status)).length };
    counts.done = counts.all - counts.open;
    Object.entries(counts).forEach(([k, n]) => { $('#n-' + k).textContent = n; });
    $('#lead').textContent = CS.t('lead')(items.length);
    const shown = shownItems();
    // computer: something is always open when the list has reports; phone: only what was tapped
    if (!phone() && shown.length && !shown.some(i => i.id === openId)) openId = shown[0].id;
    const list = $('#list'); list.innerHTML = '';
    shown.forEach((it, n) => list.append(card(it, n)));
    const empty = !shown.length;
    $('#empty').hidden = !empty;
    if (empty) {
      $('#empty-title').textContent = CS.t(items.length ? 'emptyFT' : 'emptyT');
      $('#empty-text').textContent = CS.t(items.length ? 'emptyFX' : 'emptyX');
      $('#empty .btn').hidden = !!items.length;
    }
    const open = shown.find(i => i.id === openId);
    const aside = $('#detail');
    aside.innerHTML = '';
    aside.hidden = phone() || !open;
    if (!phone() && open) aside.append(...detail(open));
    $('#grid').classList.toggle('has-detail', !aside.hidden);
  }

  function timeline(events) {
    const ol = el('ol', 'mr-tl');
    events.forEach(e => {
      const li = el('li');
      li.style.setProperty('--c', COLORS[e.status] || COLORS.new);
      const t = el('div');
      t.append(el('b', null, CS.t('s_' + e.status) || e.status), el('time', null, fmt(e.created_at)));
      if (e.note) t.append(el('span', null, e.note));
      li.append(el('i'), t);
      ol.append(li);
    });
    return ol;
  }

  function card(it, n) {
    const open = openId === it.id;
    const li = el('li', 'mr glass' + (it.changed ? ' changed' : '') + (open ? ' open' : ''));
    li.style.setProperty('--i', Math.min(n, 8));
    const head = el('button', 'mr-head'); head.type = 'button';
    head.setAttribute('aria-expanded', open);
    if (!phone()) head.setAttribute('aria-controls', 'detail');
    const ico = el('span', 'mr-ico'); ico.innerHTML = PUB.icon(it.cat);
    const t = el('span', 'mr-t');
    t.append(el('span', 'mr-num', '№' + it.number), el('span', 'mr-title', it.title), el('span', 'mr-cat', catLine(it)));
    const row = el('span', 'mr-row');
    row.append(pill(it.status, it.review));
    if (it.changed) row.append(el('span', 'mr-new', CS.t('changed')));
    row.append(el('span', 'mr-when', short(it.lastChange)));
    t.append(row);
    head.append(ico, t);
    head.insertAdjacentHTML('beforeend', svg('chev', 'mr-chev'));
    head.addEventListener('click', () => {
      // phone: a second tap closes it; computer: the right side always shows one report
      openId = phone() && openId === it.id ? null : it.id;
      confirming = false;
      render();
      if (phone() && openId) {
        const again = $(`.mr.open .mr-head`);
        again && again.closest('.mr').scrollIntoView({ block:'start', behavior: CS.reduce ? 'auto' : 'smooth' });
      }
      const d = $('#detail');
      if (!phone() && d && !d.hidden && CS.motion) CS.motion.enter(d, 'fade');
    });
    li.append(head);
    if (open && phone()) { const body = el('div', 'mr-body'); body.append(...detail(it, true)); li.append(body); }
    return li;
  }

  // the open report (the same content on the right on a computer and inside the card on a phone)
  function detail(it, inCard) {
    const out = [];
    if (!inCard) {
      const top = el('div', 'mr-d-top');
      const h = el('div');
      h.append(el('span', 'mr-d-no', '№' + it.number + ' · ' + catLine(it)), el('h2', 'mr-d-title', it.title));
      top.append(h);
      out.push(top);
      const row = el('div', 'mr-row');
      row.append(pill(it.status, it.review));
      if (it.changed) row.append(el('span', 'mr-new', CS.t('changed')));
      out.push(row);
    }
    out.push(el('p', 'mr-desc', it.desc));
    const meta = el('dl', 'mr-meta');
    const fact = (k, v, wide) => { const d = el('div', wide ? 'w' : ''); d.append(el('dt', null, CS.t(k)), el('dd', null, v)); meta.append(d); };
    fact('submitted', fmt(it.created));
    fact('updated', fmt(it.lastChange));
    if (it.address) fact('place', it.address, true);
    out.push(meta);

    if (it.review) { const b = el('div', 'mr-box review'); b.append(el('b', null, CS.t('review')), el('span', null, CS.t('reviewX'))); out.push(b); }
    if (it.reject) {                                                          // MY-3
      const b = el('div', 'mr-box reject');
      b.append(el('b', null, CS.t('rejectT')), el('span', null, CS.t('r_' + it.reject.reason) || it.reject.reason || ''));
      if (it.reject.note) b.append(el('p', null, it.reject.note));
      out.push(b);
    }
    if (it.master) {                                                          // MY-4
      const b = el('div', 'mr-box dup');
      b.append(el('b', null, CS.t('dupT')(it.master.number)), el('span', null, CS.t('dupX')));
      out.push(b, timeline(it.master.events));
    } else if (it.events.length) {
      out.push(el('p', 'mr-tl-h', CS.t('timeline')), timeline(it.events));
    }

    const actions = el('div', 'mr-actions');
    // the public report opens on the map (for a duplicate: the main report)
    const pubNo = it.master ? (PUBLIC.includes(it.master.status) ? it.master.number : null)
                            : (PUBLIC.includes(it.status) && !it.review ? it.number : null);
    if (pubNo) {
      const a = el('a', 'btn btn-ghost'); a.href = `index.html?n=${encodeURIComponent(pubNo)}`;
      a.innerHTML = svg('pin'); a.append(CS.t('onMap'));
      actions.append(a);
    }
    if (it.status === 'new' && !it.master) {                                  // MY-2: the server decides; the button only shows while status is "new"
      const w = el('button', 'btn btn-danger-line', CS.t('withdraw')); w.type = 'button';
      w.addEventListener('click', () => { confirming = true; render(); const y = $('.mr-confirm .btn-danger'); y && y.focus(); });
      actions.append(w);
    }
    if (confirming && it.status === 'new' && !it.master) {
      const c = el('div', 'mr-confirm');
      c.append(el('p', null, CS.t('withdrawQ')));
      const b2 = el('div', 'mr-confirm-b');
      const yes = el('button', 'btn btn-danger', CS.t('yes')); yes.type = 'button';
      const no = el('button', 'btn btn-ghost', CS.t('no')); no.type = 'button';
      no.addEventListener('click', () => { confirming = false; render(); });
      yes.addEventListener('click', async () => {
        yes.disabled = no.disabled = true;
        const { error } = await ctx.sb.rpc('withdraw_report', { p_report_id:it.id });
        confirming = false;
        if (error) {
          console.warn('[CallSliven] withdraw_report:', error);
          showAlert(error.message && /fetch|network/i.test(error.message) ? 'eNetwork' : 'eWithdraw');
          return render();
        }
        toast('withdrawn');
        await refresh();
      });
      b2.append(yes, no); c.append(b2);
      out.push(c);
    } else if (actions.children.length) out.push(actions);
    return out;
  }

  /* ═════════ Tabs ═════════ */
  $$('#tabs button').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f; confirming = false;
    $$('#tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
    render();
  }));
  mq.addEventListener && mq.addEventListener('change', () => { if (ctx) render(); });

  async function refresh() {
    try { items = await load(); $('#alert').classList.remove('show'); alertKey = null; }
    catch (e) { console.warn('[CallSliven] my reports:', e); showAlert('eLoad'); }
    $('#loading').hidden = true;
    render();
  }

  document.addEventListener('cs:lang', () => {
    document.title = CS.t('docTitle') + ' · CallSliven';
    if (ctx) render();
    if (alertKey) $('#alert .alert-text').textContent = CS.t(alertKey);
  });

  CS.start();
  document.title = CS.t('docTitle') + ' · CallSliven';
  CS.requireUser().then(async c => {
    if (!c) return;
    ctx = c;
    // MY-1: "changed" = a new event since this browser last opened the page
    const key = 'cs_my_seen_' + c.user.id;
    try { seenBefore = +localStorage.getItem(key) || 0; } catch (e) {}
    await refresh();
    try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
  });
})();
