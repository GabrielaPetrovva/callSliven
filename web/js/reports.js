/* CallSliven — public reports (PUB-1…4): a list and the chosen report, over a blurred map. Only real data:
   list    → search_public_reports (search, category, status, place, period, sort; 20 per page)
   places  → public_settlements (places that have public reports; the count follows the other filters, migration 032)
   report  → get_public_report (title, description, status, place, dates, "N more", public history)
   No photos anywhere: report photos are never public (PUB-5).
   Filters and the chosen report stay in the URL, e.g. reports.html?cat=3&status=new,in_progress&place=Кермен&period=30&sort=updated&q=дупка&n=2026418 */
(() => {
  const { $, $$ } = CS;
  const PAGE = 20;
  const phone = () => matchMedia('(max-width:860px)').matches;
  const loc = () => (CS.lang === 'bg' ? 'bg-BG' : 'en-GB');

  CS.addStrings({
    bg: {
      pageTitle:'Сигнали в Сливен', listTitle:'Списък със сигнали', toMap:'Виж на картата', filtersLabel:'Филтри', fPeriod:'Период',
      countLine:n => n === 1 ? '<b>1</b> публичен сигнал · местата са показани приблизително' : `<b>${n}</b> публични сигнала · местата са показани приблизително`,
      countFiltered:n => `Намерени: <b>${n}</b>`,
      listSum:(n, sort) => `<b>${n}</b> ${n === 1 ? 'сигнал' : 'сигнала'} · ${sort}`, range:(a, b) => `${a}–${b}`,
      searchLabel:'Търсене на сигнали', searchPh:'Търси по улица или проблем',
      fCategory:'Категория', allCats:'Всички категории', fSort:'Подреждане', sortNew:'Най-нови', sortOld:'Най-стари', sortUpd:'Последно променени',
      sortNewL:'най-нови първо', sortOldL:'най-стари първо', sortUpdL:'последно променени първо',
      catUnknown:'Избрана категория', fStatus:'Статус', allStatuses:'Всички статуси', statusMany:n => `${n} статуса`,
      fPlace:'Населено място', allPlaces:'Всички места',
      p7:'7 дни', p30:'30 дни', pAll:'Всички', clear:'Изчисти филтрите', activeN:n => `${n} ${n === 1 ? 'активен филтър' : 'активни филтъра'}`,
      more:'Покажи още', moreN:n => `+${n} ${n === 1 ? 'гражданин' : 'граждани'}`,
      noneT:'Още няма публични сигнали', noneX:'Когато граждани подадат сигнали и те минат проверка, ще ги видиш тук и на картата.',
      emptyT:'Няма сигнали по тези филтри', emptyX:'Опитай друга категория, статус, място или период, или изчисти филтрите.',
      eLoad:'Сигналите не се заредиха. Провери интернета си и презареди страницата.', docTitle:'Сигнали',
      eCats:'Категориите не се заредиха, затова менюто „Категория“ е празно. Презареди страницата, за да избереш категория.',
      fPlaceT:'Място', fSubmitted:'Подаден', fUpdated:'Последна промяна', fSupport:'Подкрепа', supportN:n => `още ${n} ${n === 1 ? 'гражданин' : 'граждани'}`,
      timeline:'Хронология', approx:'Мястото е показано приблизително.', showOnMap:'Отвори сигнала', share:'Сподели',
      copied:'Линкът е копиран', copyFail:'Линкът не можа да се копира', noAddr:'Без адрес', reportNo:n => `№ ${n}`,
      dLoading:'Зареждам сигнала…', dError:'Сигналът не се зареди. Опитай отново.', dGone:'Сигналът вече не е публичен.', close:'Затвори', dash:'—'
    },
    en: {
      pageTitle:'Reports in Sliven', listTitle:'List of reports', toMap:'See on the map', filtersLabel:'Filters', fPeriod:'Period',
      countLine:n => n === 1 ? '<b>1</b> public report · locations are approximate' : `<b>${n}</b> public reports · locations are approximate`,
      countFiltered:n => `Found: <b>${n}</b>`,
      listSum:(n, sort) => `<b>${n}</b> ${n === 1 ? 'report' : 'reports'} · ${sort}`, range:(a, b) => `${a}–${b}`,
      searchLabel:'Search reports', searchPh:'Search by street or problem',
      fCategory:'Category', allCats:'All categories', fSort:'Sort', sortNew:'Newest first', sortOld:'Oldest first', sortUpd:'Recently updated',
      sortNewL:'newest first', sortOldL:'oldest first', sortUpdL:'recently updated first',
      catUnknown:'Chosen category', fStatus:'Status', allStatuses:'All statuses', statusMany:n => `${n} statuses`,
      fPlace:'Town or village', allPlaces:'All places',
      p7:'7 days', p30:'30 days', pAll:'All', clear:'Clear filters', activeN:n => `${n} active ${n === 1 ? 'filter' : 'filters'}`,
      more:'Show more', moreN:n => `+${n} ${n === 1 ? 'citizen' : 'citizens'}`,
      noneT:'No public reports yet', noneX:'When citizens submit reports and they pass review, you will see them here and on the map.',
      emptyT:'No reports match these filters', emptyX:'Try another category, status, place or period, or clear the filters.',
      eLoad:"Reports didn't load. Check your internet and reload the page.", docTitle:'Reports',
      eCats:"Categories didn't load, so the Category menu is empty. Reload the page to choose a category.",
      fPlaceT:'Place', fSubmitted:'Submitted', fUpdated:'Last change', fSupport:'Support', supportN:n => `${n} more ${n === 1 ? 'citizen' : 'citizens'}`,
      timeline:'Timeline', approx:'The location is shown approximately.', showOnMap:'Open the report', share:'Share',
      copied:'Link copied', copyFail:"The link couldn't be copied", noAddr:'No address', reportNo:n => `No. ${n}`,
      dLoading:'Loading the report…', dError:"The report didn't load. Try again.", dGone:'This report is no longer public.', close:'Close', dash:'—'
    }
  });

  const state = { q:'', cat:'', st:[], place:'', period:'all', sort:'newest' };
  let sb = null, cats = [], catsFailed = false, places = [], items = [], total = 0, offset = 0, seq = 0;
  let chosen = null;          // number of the report on the right
  let current = null;         // its data

  /* ═════════ URL ⇄ state ═════════ */
  function readUrl() {
    const p = new URLSearchParams(location.search);
    state.q = (p.get('q') || '').slice(0, 100);
    state.cat = /^\d+$/.test(p.get('cat') || '') ? p.get('cat') : '';
    state.st = [...new Set((p.get('status') || '').split(',').filter(s => PUB.STATUSES.includes(s)))];
    state.place = (p.get('place') || '').trim().slice(0, 60);
    state.period = ['7', '30'].includes(p.get('period')) ? p.get('period') : 'all';
    state.sort = ['oldest', 'updated'].includes(p.get('sort')) ? p.get('sort') : 'newest';
    const n = p.get('n') || p.get('number');
    chosen = /^\d+$/.test(n || '') ? Number(n) : null;
  }
  function urlFor(n = chosen) {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.cat) p.set('cat', state.cat);
    if (state.st.length) p.set('status', state.st.join(','));
    if (state.place) p.set('place', state.place);
    if (state.period !== 'all') p.set('period', state.period);
    if (state.sort !== 'newest') p.set('sort', state.sort);
    if (n) p.set('n', n);
    const qs = p.toString();
    return location.pathname + (qs ? '?' + qs : '');
  }
  const writeUrl = () => history.replaceState(history.state, '', urlFor());
  const fromDate = () => state.period === 'all' ? null : new Date(Date.now() - (+state.period) * 864e5).toISOString().slice(0, 10);
  const filters = () => ({
    p_query:state.q.trim() || null, p_category_id:state.cat ? +state.cat : null, p_from:fromDate(), p_to:null,
    p_statuses:state.st.length ? state.st : null, p_settlement:state.place || null
  });
  const activeCount = () => (state.q.trim() ? 1 : 0) + (state.cat ? 1 : 0) + (state.st.length ? 1 : 0)
    + (state.place ? 1 : 0) + (state.period !== 'all' ? 1 : 0);

  /* ═════════ Small helpers (all text from the database goes in as text, SEC-5) ═════════ */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const DONE = s => s === 'resolved' || s === 'closed';
  const pill = (s, big) => { const p = el('span', 'rx-pill st-' + s + (big ? ' big' : '')); p.append(el('i'), CS.t('s_' + s) || s); return p; };
  const dShort = iso => {
    const d = new Date(iso), days = Math.floor((Date.now() - d) / 864e5);
    const t = d.toLocaleTimeString(loc(), { hour:'2-digit', minute:'2-digit' });
    if (days < 1 && d.getDate() === new Date().getDate()) return (CS.lang === 'bg' ? 'днес, ' : 'today, ') + t;
    const M = CS.lang === 'bg' ? ['яну', 'фев', 'мар', 'апр', 'май', 'юни', 'юли', 'авг', 'сеп', 'окт', 'ное', 'дек']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate()} ${M[d.getMonth()]}, ${t}`;
  };
  const dLong = iso => { const d = new Date(iso); return d.toLocaleDateString(loc(), { day:'numeric', month:'long' }) + ', ' + d.toLocaleTimeString(loc(), { hour:'2-digit', minute:'2-digit' }); };
  const placeOf = a => (a || '').trim() || CS.t('noAddr');

  /* ═════════ Controls ═════════ */
  const catIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>';
  const sortIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>';
  const statusIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>';
  const placeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>';
  const ddCat = CS.dropdown($('#dd-cat'), { icon:catIcon, label:() => CS.t('fCategory'), value:'', isActive:v => !!v, onChange:v => { state.cat = v; reload(); } });
  const ddStatus = CS.dropdown($('#dd-status'), { icon:statusIcon, label:() => CS.t('fStatus'), value:[], multi:true,
    isActive:v => v.length > 0, many:n => CS.t('statusMany')(n), onChange:v => { state.st = PUB.STATUSES.filter(s => v.includes(s)); reload(); } });
  const ddPlace = CS.dropdown($('#dd-place'), { icon:placeIcon, label:() => CS.t('fPlace'), value:'', isActive:v => !!v, onChange:v => { state.place = v; reload(false); } });
  const ddSort = CS.dropdown($('#dd-sort'), { icon:sortIcon, label:() => CS.t('fSort'), value:'newest', onChange:v => { state.sort = v; reload(false); } });

  function renderCats() {
    const opts = cats.map(c => ({ value:String(c.id), label:PUB.catName(c.name), icon:`<span class="dd-ico">${PUB.icon(c.name)}</span>` }));
    if (catsFailed && state.cat && !opts.some(o => o.value === state.cat)) opts.push({ value:state.cat, label:CS.t('catUnknown') });
    ddCat.update([{ value:'', label:CS.t('allCats') }, ...opts], state.cat);
    $('#cat-error').hidden = !catsFailed;
    $('#cat-error').textContent = catsFailed ? CS.t('eCats') : '';
  }
  function renderPlaces() {
    ddPlace.update([{ value:'', label:CS.t('allPlaces') }, ...places.map(p => ({ value:p.name, label:p.name, meta:p.count }))], state.place);
    $('#dd-place').hidden = !places.length && !state.place;
  }
  function renderControls() {
    renderCats();
    ddStatus.update([{ value:'', label:CS.t('allStatuses') },
      ...PUB.STATUSES.map(s => ({ value:s, label:CS.t('s_' + s), icon:`<span class="dd-dot" style="--c:${PUB.COLORS[s]}"></span>` }))], [...state.st]);
    renderPlaces();
    ddSort.update([['newest', 'sortNew'], ['oldest', 'sortOld'], ['updated', 'sortUpd']].map(([v, k]) => ({ value:v, label:CS.t(k) })), state.sort);
    $$('#period button').forEach(b => { const on = b.dataset.period === state.period; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const n = activeCount();
    $('#active-bar').hidden = !n;
    $('#active-text').textContent = n ? CS.t('activeN')(n) : '';
  }

  /* ═════════ Places (032): the count follows the other filters ═════════ */
  let placeSeq = 0;
  async function loadPlaces() {
    const my = ++placeSeq, f = filters();
    const { data, error } = await sb.rpc('public_settlements', { p_query:f.p_query, p_category_id:f.p_category_id, p_from:f.p_from, p_to:f.p_to, p_statuses:f.p_statuses });
    if (my !== placeSeq) return false;
    if (error) { console.warn('[CallSliven] public_settlements:', error); return false; }
    places = (data || []).map(r => ({ name:r.out_settlement, count:Number(r.out_count) }));
    renderPlaces();
    return true;
  }

  /* ═════════ List ═════════ */
  function row(r, i) {
    const li = el('li', 'rx-row' + (r.out_number === chosen ? ' on' : ''));
    li.style.setProperty('--i', Math.min(i % PAGE, 10));
    const b = el('button'); b.type = 'button'; b.dataset.n = r.out_number;
    if (r.out_number === chosen) b.setAttribute('aria-current', 'true');
    const ico = el('span', 'rx-ico' + (DONE(r.out_status) ? ' done' : '')); ico.innerHTML = PUB.icon(r.out_category);
    const mid = el('span', 'rx-mid');
    mid.append(el('span', 'rx-t', r.out_title), el('span', 'rx-s', `${CS.t('reportNo')(r.out_number)} · ${placeOf(r.out_address)}`));
    const right = el('span', 'rx-r');
    right.append(pill(r.out_status), el('span', 'rx-d', dShort(r.out_last_update || r.out_created_at)));
    if (r.out_more_count > 0) right.append(el('span', 'rx-m', CS.t('moreN')(Number(r.out_more_count))));
    b.append(ico, mid, right);
    // phone: straight to the full report on the map page; desktop: the panel on the right
    b.addEventListener('click', () => { if (phone()) openReport(r.out_number); else choose(r.out_number, true); });
    li.append(b);
    return li;
  }
  function renderList() {
    const list = $('#list'); list.innerHTML = '';
    items.forEach((r, i) => list.append(row(r, i)));
    $('#count-line').innerHTML = activeCount() ? CS.t('countFiltered')(total) : (total ? CS.t('countLine')(total) : '');
    const sortL = CS.t({ newest:'sortNewL', oldest:'sortOldL', updated:'sortUpdL' }[state.sort]);
    $('#list-sum').innerHTML = total ? CS.t('listSum')(total, sortL) : '';
    $('#list-range').textContent = items.length ? CS.t('range')(1, items.length) : '';
    $('#more').hidden = items.length >= total;
    const empty = !items.length;
    $('#empty').hidden = !empty;
    if (empty) {
      const filtered = activeCount() > 0;
      $('#empty-title').textContent = CS.t(filtered ? 'emptyT' : 'noneT');
      $('#empty-text').textContent = CS.t(filtered ? 'emptyX' : 'noneX');
      $('#clear2').hidden = !filtered; $('#empty-submit').hidden = filtered;
    }
  }
  const markChosen = () => $$('#list button[data-n]').forEach(b => {
    const on = Number(b.dataset.n) === chosen;
    b.parentElement.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });

  async function loadPage(reset) {
    const my = ++seq;
    if (reset) { offset = 0; $('#loading').hidden = false; $('#list').innerHTML = ''; $('#empty').hidden = true; $('#more').hidden = true; }
    $('#error').hidden = true;
    const { data, error } = await sb.rpc('search_public_reports', { ...filters(), p_sort:state.sort, p_limit:PAGE, p_offset:offset });
    if (my !== seq) return;
    $('#loading').hidden = true;
    $('#more').classList.remove('loading'); $('#more').disabled = false;
    if (error) { console.warn('[CallSliven] search_public_reports:', error); $('#error').textContent = CS.t('eLoad'); $('#error').hidden = false; return; }
    const rows = data || [];
    items = reset ? rows : items.concat(rows);
    total = rows.length ? Number(rows[0].out_total) : (reset ? 0 : total);
    offset = items.length;
    renderList();
    if (reset && CS.motion) CS.motion.stagger($('#list'));
    // desktop: something is always on the right; the first report when nothing was chosen
    if (reset && !phone()) {
      if (chosen && current && current.out_number === chosen) return;
      if (chosen) choose(chosen, false);
      else if (items.length) choose(items[0].out_number, false);
      else showDetail(false);
    }
  }
  $('#more').addEventListener('click', () => { $('#more').classList.add('loading'); $('#more').disabled = true; loadPage(false); });

  /* ═════════ The chosen report ═════════ */
  // a report opens on the map page; "from=reports" makes its back arrow return here (home.js)
  const openUrl = n => `index.html?n=${encodeURIComponent(n)}&from=reports`;
  // remember this exact address (filters, page) so the map page can come back to it
  const keepBack = () => { try { sessionStorage.setItem('cs_back_reports', location.href); } catch (e) {} };
  const openReport = n => { keepBack(); location.href = openUrl(n); };
  $('#d-map').addEventListener('click', keepBack);                 // "Open the report" on a computer
  let dSeq = 0, openedFromList = false;
  const detail = $('#detail');
  function showDetail(on) {
    if (on === !detail.hidden) return;
    if (on) { detail.hidden = false; if (phone()) document.body.classList.add('rx-open'); }
    else { detail.hidden = true; document.body.classList.remove('rx-open'); }
  }
  async function choose(n, byUser) {
    chosen = n; markChosen();
    if (byUser && phone()) { history.pushState({ rx:n }, '', urlFor(n)); openedFromList = true; }
    else writeUrl();
    showDetail(true);
    if (current && current.out_number === n) { renderDetail(); focusDetail(byUser); return; }
    const my = ++dSeq;
    detail.classList.add('busy');
    $('#d-load').hidden = false; $('#d-load').textContent = CS.t('dLoading');
    const { data, error } = await sb.rpc('get_public_report', { p_number:n });
    if (my !== dSeq) return;
    detail.classList.remove('busy');
    if (error) { console.warn('[CallSliven] get_public_report:', error); $('#d-load').textContent = CS.t('dError'); return; }
    const r = Array.isArray(data) ? data[0] : data;
    if (!r) { $('#d-load').textContent = CS.t('dGone'); current = null; clearDetail(); return; }
    $('#d-load').hidden = true;
    current = r;
    if (r.out_number !== n) { chosen = r.out_number; markChosen(); writeUrl(); }   // a duplicate leads to the main report
    renderDetail();
    if (CS.motion && !CS.reduce) CS.motion.enter($('.rx-d-cat').parentElement, 'fade', 220);
    focusDetail(byUser);
  }
  function focusDetail(byUser) { if (byUser) $('#d-title').focus({ preventScroll:!phone() }); }
  function clearDetail() { ['#d-cat', '#d-title', '#d-desc', '#d-place', '#d-created', '#d-updated', '#d-no'].forEach(s => { $(s).textContent = ''; }); $('#d-status').innerHTML = ''; $('#d-tl').innerHTML = ''; $('#d-ico').innerHTML = ''; }

  // the four public steps; "closed" ends the line where it happened
  const STEPS = ['new', 'sent', 'in_progress', 'resolved'];
  function renderDetail() {
    const r = current; if (!r) return;
    $('#d-ico').innerHTML = PUB.icon(r.out_category);
    $('#d-ico').classList.toggle('done', DONE(r.out_status));
    $('#d-cat').textContent = PUB.catLine(r.out_category, r.out_subcategory);
    $('#d-title').textContent = r.out_title;
    $('#d-status').replaceChildren(pill(r.out_status, true));
    $('#d-no').textContent = CS.t('reportNo')(r.out_number);
    $('#d-desc').textContent = r.out_description || '';
    $('#d-place').textContent = placeOf(r.out_address);
    $('#d-created').textContent = dLong(r.out_created_at);
    $('#d-updated').textContent = dLong(r.out_last_update || r.out_created_at);
    const more = Number(r.out_more_count) || 0;
    $('#d-more-wrap').hidden = !more;
    $('#d-more').textContent = more ? CS.t('supportN')(more) : '';
    $('#d-map').href = openUrl(r.out_number);
    // timeline: what happened (first time each step was reached), then the steps still ahead
    const events = Array.isArray(r.out_events) ? r.out_events : [];
    const first = {};
    events.forEach(e => { if (!first[e.status]) first[e.status] = e.at; });
    const ol = $('#d-tl'); ol.innerHTML = '';
    const line = r.out_status === 'closed' ? [...STEPS.filter(s => first[s]), 'closed'] : STEPS;
    line.forEach(s => {
      const li = el('li', first[s] || s === r.out_status ? 'done' : 'ahead');
      li.append(el('span', null, CS.t('s_' + s)), el('time', null, first[s] ? dShort(first[s]) : CS.t('dash')));
      ol.append(li);
    });
  }

  function closeDetail() {
    if (!phone()) return;
    if (openedFromList && history.state && history.state.rx) history.back();
    else { chosen = null; writeUrl(); showDetail(false); markChosen(); }
  }
  $('#d-close').addEventListener('click', closeDetail);
  addEventListener('popstate', () => {
    readUrl();
    if (!chosen) { openedFromList = false; showDetail(false); markChosen(); return; }
    choose(chosen, false);
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && phone() && !detail.hidden) closeDetail(); });
  // from phone to desktop width: something must be on the right
  matchMedia('(max-width:860px)').addEventListener('change', e => {
    document.body.classList.toggle('rx-open', e.matches && !detail.hidden);
    if (!e.matches && detail.hidden && items.length) choose(chosen || items[0].out_number, false);
  });

  // share: the phone's own share sheet, or copy the link
  let toastT;
  const toast = key => { const t = $('#toast'); t.textContent = CS.t(key); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); };
  $('#d-share').addEventListener('click', async () => {
    if (!current) return;
    const url = new URL(`reports.html?n=${current.out_number}`, location.href).href;
    if (navigator.share && phone()) { try { await navigator.share({ title:current.out_title, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('copied'); } catch (e) { toast('copyFail'); }
  });

  /* ═════════ Reload with the filters ═════════ */
  function reload(withPlaces = true) {
    writeUrl(); renderControls(); loadPage(true);
    if (withPlaces && sb) loadPlaces();
  }
  let qTimer;
  $('#q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value; reload(); }, 300); });
  $('#search-form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(qTimer); state.q = $('#q').value; reload(); });
  $('#period').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { state.period = b.dataset.period; reload(); } });
  const clearAll = () => { Object.assign(state, { q:'', cat:'', st:[], place:'', period:'all' }); $('#q').value = ''; reload(); };
  $('#clear').addEventListener('click', clearAll);
  $('#clear2').addEventListener('click', clearAll);

  /* ═════════ The blurred map behind (no interaction) ═════════ */
  function initBgMap() {
    if (!window.L || !$('#bgmap')) return;
    const m = L.map('bgmap', { zoomControl:false, attributionControl:false, dragging:false, scrollWheelZoom:false, doubleClickZoom:false,
      boxZoom:false, keyboard:false, touchZoom:false, tap:false, inertia:false }).setView([42.6824, 26.3229], 15);
    CS.tiles(m);
  }

  document.addEventListener('cs:lang', () => {
    document.title = CS.t('docTitle') + ' · CallSliven';
    renderControls();
    if (sb) { renderList(); renderDetail(); }
    if (!$('#error').hidden) $('#error').textContent = CS.t('eLoad');
  });

  /* ═════════ Start ═════════ */
  readUrl();
  $('#q').value = state.q;
  initBgMap();
  CS.start();
  document.title = CS.t('docTitle') + ' · CallSliven';
  renderControls();
  CS.client().then(async client => {
    sb = client;
    const [c, placesOk] = await Promise.all([sb.from('categories').select('id, name, sort_order').order('sort_order').order('name'), loadPlaces()]);
    let catDropped = false;
    if (c.error) { console.warn('[CallSliven] categories:', c.error); catsFailed = true; }
    else {
      cats = c.data || [];
      if (state.cat && !cats.some(x => String(x.id) === state.cat)) { state.cat = ''; catDropped = true; }
    }
    if (placesOk && state.place && !places.some(x => x.name === state.place)) state.place = '';
    reload(catDropped);
    if (phone() && chosen) location.replace(openUrl(chosen));   // a shared link on a phone opens the full report
  }).catch(e => {
    console.warn('[CallSliven] client:', e);
    $('#loading').hidden = true; $('#error').textContent = CS.t('eLoad'); $('#error').hidden = false;
  });
})();
