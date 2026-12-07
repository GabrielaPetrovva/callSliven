/* CallSliven — home page (Concept 03 · Premium Minimal): the map of public reports.
   Real data only, the same functions as reports.html:
     points → public_map_points (category, status, period, search; up to 500 newest)
     detail → get_public_report (one report with its public timeline; report photos and the submitter are never public)
     stats  → public_stats      (migration 033: total, resolved, average days to resolve)
   Intro: the map opens on the municipality and flies to the newest report (skipped with prefers-reduced-motion).
   A click on a report opens its detail over the map without reloading; the address becomes index.html?n=418,
   so the link can be shared, and Back / Esc / ✕ close it with the map exactly as it was. */
(() => {
  const { $, $$, reduce } = CS;
  // listen only if the element is on the page, so an older index.html can't stop the whole script
  const on = (sel, ev, fn) => { const e = document.querySelector(sel); if (e) e.addEventListener(ev, fn); };
  const ICON = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I_ALL = ICON('<path d="M3 5h18M6 12h12M10 19h4"/>');
  const I_CLOCK = ICON('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
  const SHOWN_CATS = 3;              // categories shown before "+N"
  const ORDER = ['new', 'sent', 'in_progress', 'resolved'];

  CS.addStrings({
    bg: {
      stageTitle:'Карта на публичните сигнали в община Сливен', mapLabel:'Карта на сигналите',
      mainNav:'Основно меню', navMap:'Карта на сигналите', navHead:'Навигация', personal:'Лично', menu:'Меню',
      cpTitle:'Карта на сигналите', cpSub:'Числата следват видимата част на картата', cpHide:'Скрий панела', cpShow:'Покажи панела',
      inView:'в изгледа', vNew:'нови', vDone:'решени', layers:'Слоеве', categories:'Категории',
      lNew:'Нови и изпратени', lProg:'В обработка', lDone:'Решени и затворени',
      reportHere:'Подай сигнал на това място', locate:'Моето местоположение',
      locFar:'Местоположението ти е извън община Сливен.', locOff:'Браузърът не дава достъп до местоположението.',
      pill:(t, r, tn, rn) => `<span class="pl-place">Община Сливен · </span><b>${t}</b> ${tn === 1 ? 'сигнал' : 'сигнала'} · <b>${r}</b> ${rn === 1 ? 'решен' : 'решени'}`, cluster:n => `${n} сигнала тук, приближи`,
      searchLabel:'Търсене на сигнали', searchPh:'Търси улица или сигнал',
      filtersLabel:'Филтри', legendLabel:'Статус', all:'Всички', last30:'Последните 30 дни', fewer:'По-малко',
      moreCats:n => `+${n}`, moreCatsLabel:n => `Покажи още ${n} категории`,
      stTotal:'сигнала', stResolved:'решени', stDays:'средно до решаване', days:n => `${n} ${n === '1' ? 'ден' : 'дни'}`, lessDay:'под 1 ден',
      zoomLabel:'Мащаб', zoomIn:'Приближи', zoomOut:'Отдалечи', close:'Затвори',
      noneT:'Още няма публични сигнали', noneX:'Когато граждани подадат сигнали и те минат проверка, ще ги видиш на картата.',
      emptyT:'Няма сигнали по тези филтри', emptyX:'Опитай друга категория, статус или период.',
      eLoad:'Сигналите не се заредиха. Провери интернета си и презареди страницата.',
      // detail
      toMapLong:'Обратно към картата', toMap:'Към картата', toReportsLong:'Обратно към сигналите', toReports:'Към сигналите', share:'Сподели', copyLink:'Копирай линка', link:'Линк',
      copied:'Линкът е копиран', copyFail:'Линкът не се копира. Копирай го от адресната лента.',
      approxPlace:'Мястото е показано приблизително', timeline:'Хронология', status:'Статус', loading:'Зарежда се…',
      reportNo:n => `Сигнал № ${n}`, submitted:d => `Подаден ${d}`, lastChange:'Последна промяна', noAddr:'Адресът не е определен',
      done:'Готово', now:'Сега', stepOf:(i, n) => `${i} от ${n}`, sameMore:n => `Още <b>${n}</b> ${n === 1 ? 'гражданин' : 'граждани'}`,
      eReport:'Сигналът не се зареди. Провери интернета си и опитай пак.', notFound:'Този сигнал не е наличен.',
      howTitle:'Четири стъпки до по‑добра улица', howLead:'Не е нужно да знаеш коя институция отговаря. Ние поемаме оттам.',
      s1t:'Регистрирай се', s1d:'Създай профил и потвърди имейла си с код.',
      s2t:'Подай сигнал', s2d:'Опиши проблема, отбележи го на картата и добави до 3 снимки.',
      s3t:'Насочваме го', s3d:'Администратор преглежда сигнала и го изпраща на отговорната институция.',
      s4t:'Следи статуса', s4d:'Всяка промяна е публична, докато проблемът бъде решен.',
      faqTitle:'Често задавани въпроси', howEyebrow:'Как работи', faqEyebrow:'ЧЗВ',
      step1:'Стъпка 1 от 4', step2:'Стъпка 2 от 4', step3:'Стъпка 3 от 4', step4:'Стъпка 4 от 4',
      pvEmail:'Имейл', pvMun:'Община Сливен', pvVik:'ВиК Сливен', twoMin:'Отнема около две минути',
      sosT:'Спешен случай? Звънни на 112', sosD:'Газ, паднали кабели и пожар не се подават тук.',
      moreT:'Не намери отговор?', moreD:'Виж страницата „Помощ“.',
      q1:'Трябва ли да се регистрирам?', a1:'Да. За да подадеш сигнал, ти трябва профил с потвърден имейл. Разглеждането и търсенето на сигнали е свободно за всички.',
      q2:'Виждат ли другите личните ми данни?', a2:'Не. Името, имейлът, телефонът и снимките ти остават скрити. Мястото на проблема се показва приблизително.',
      q3:'Колко време отнема решаването на сигнал?', a3:'Зависи от проблема и от отговорната институция. Можеш да следиш публично всяка промяна в статуса, докато бъде решен.',
      q4:'Какво става, ако сигналът ми бъде отхвърлен?', a4:'Получаваш имейл с причината. Виждаш я и в „Моите сигнали“.',
      q5:'Какви проблеми мога да подам?', a5:'Пътища, комунални услуги (осветление, ток, вода, газ, топлоснабдяване), околна среда, животни, строителство, транспорт и обществен ред, безопасност, здраве и хигиена. Ако нищо не пасва, избери „Друго“.'
    },
    en: {
      stageTitle:'Map of public reports in Sliven Municipality', mapLabel:'Map of reports',
      mainNav:'Main menu', navMap:'Map of reports', navHead:'Navigation', personal:'Personal', menu:'Menu',
      cpTitle:'Map of reports', cpSub:'The numbers follow the visible part of the map', cpHide:'Hide the panel', cpShow:'Show the panel',
      inView:'in view', vNew:'new', vDone:'resolved', layers:'Layers', categories:'Categories',
      lNew:'New and sent', lProg:'In progress', lDone:'Resolved and closed',
      reportHere:'Report a problem at this place', locate:'My location',
      locFar:'Your location is outside Sliven Municipality.', locOff:"The browser doesn't share your location.",
      pill:(t, r, tn) => `<span class="pl-place">Sliven Municipality · </span><b>${t}</b> ${tn === 1 ? 'report' : 'reports'} · <b>${r}</b> resolved`, cluster:n => `${n} reports here, zoom in`,
      searchLabel:'Search reports', searchPh:'Search a street or report',
      filtersLabel:'Filters', legendLabel:'Status', all:'All', last30:'Last 30 days', fewer:'Fewer',
      moreCats:n => `+${n}`, moreCatsLabel:n => `Show ${n} more categories`,
      stTotal:'reports', stResolved:'resolved', stDays:'on average to resolve', days:n => `${n} ${n === '1' ? 'day' : 'days'}`, lessDay:'under 1 day',
      zoomLabel:'Zoom', zoomIn:'Zoom in', zoomOut:'Zoom out', close:'Close',
      noneT:'No public reports yet', noneX:'When citizens submit reports and they pass review, you will see them on the map.',
      emptyT:'No reports match these filters', emptyX:'Try another category, status or period.',
      eLoad:"Reports didn't load. Check your internet and reload the page.",
      toMapLong:'Back to the map', toMap:'To the map', toReportsLong:'Back to the reports', toReports:'To the reports', share:'Share', copyLink:'Copy the link', link:'Link',
      copied:'Link copied', copyFail:"The link wasn't copied. Copy it from the address bar.",
      approxPlace:'The place is shown approximately', timeline:'Timeline', status:'Status', loading:'Loading…',
      reportNo:n => `Report No. ${n}`, submitted:d => `Submitted ${d}`, lastChange:'Last change', noAddr:'Address not determined',
      done:'Done', now:'Now', stepOf:(i, n) => `${i} of ${n}`, sameMore:n => `<b>${n}</b> more ${n === 1 ? 'citizen' : 'citizens'}`,
      eReport:"The report didn't load. Check your internet and try again.", notFound:'This report is not available.',
      howTitle:'Four steps to a better street', howLead:"You don't need to know which institution is responsible. We take it from there.",
      s1t:'Register', s1d:'Create a profile and confirm your email with a code.',
      s2t:'Submit a report', s2d:'Describe the problem, mark it on the map and add up to 3 photos.',
      s3t:'We forward it', s3d:'An administrator reviews the report and sends it to the responsible institution.',
      s4t:'Track the status', s4d:'Every change is public until the problem is resolved.',
      faqTitle:'Frequently asked questions', howEyebrow:'How it works', faqEyebrow:'FAQ',
      step1:'Step 1 of 4', step2:'Step 2 of 4', step3:'Step 3 of 4', step4:'Step 4 of 4',
      pvEmail:'Email', pvMun:'Sliven Municipality', pvVik:'ViK Sliven', twoMin:'Takes about two minutes',
      sosT:'Emergency? Call 112', sosD:'Gas leaks, fallen cables and fire are not reported here.',
      moreT:"Didn't find an answer?", moreD:'See the Help page.',
      q1:'Do I need to register?', a1:'Yes. To submit a report you need a profile with a confirmed email. Browsing and searching reports is open to everyone.',
      q2:'Is my personal information visible to others?', a2:'No. Your name, email, phone and photos stay private. The location of the problem is shown only approximately.',
      q3:'How long does it take to resolve a report?', a3:"It depends on the problem and the responsible institution. You can follow every status change publicly until it's resolved.",
      q4:'What happens if my report is rejected?', a4:'You get an email with the reason. You can also see it in My reports.',
      q5:'Which problems can I report?', a5:'Roads, utilities (lighting, electricity, water, gas, heating), environment, animals, construction, transport and public order, safety, and health and hygiene. If nothing fits, choose Other.'
    }
  });

  const state = { q:'', cat:'', recent:false, layers:{ g1:true, g2:true, g3:true } };
  // layers group the statuses: new + sent · in progress · resolved + closed
  const GROUP = { new:'g1', sent:'g1', in_progress:'g2', resolved:'g3', closed:'g3' };
  const onLayer = r => state.layers[GROUP[r.out_status] || 'g1'];
  const AREA = [[42.30, 25.75], [42.95, 26.85]];   // the same box as on submit.html
  let sb = null, cats = [], catsOpen = false, points = [], stats = null, noteKey = null;
  let pointsSeq = 0, statsSeq = 0, reportSeq = 0, introDone = false;
  let selectedNo = null;             // the marker shown as chosen on the main map
  const stage = $('#stage'), detail = $('#detail');
  const isPhone = () => matchMedia('(max-width:860px)').matches;
  const loc = () => CS.lang === 'bg' ? 'bg-BG' : 'en-GB';
  const fromDate = () => state.recent ? new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10) : null;
  const filters = () => ({ p_category_id:state.cat ? +state.cat : null, p_from:fromDate(), p_to:null,
    p_query:state.q.trim() || null, p_statuses:null, p_settlement:null });
  const filtered = () => !!(state.cat || state.recent || state.q.trim() || !state.layers.g1 || !state.layers.g2 || !state.layers.g3);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const hhmm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const dateLong = iso => { const d = new Date(iso); return `${d.toLocaleDateString(loc(), { day:'numeric', month:'long', year:'numeric' })}, ${hhmm(d)}`; };
  const dateShort = iso => { const d = new Date(iso); return `${d.toLocaleDateString(loc(), { day:'numeric', month:'long' })}, ${hhmm(d)}`; };

  /* ═════════ Main map ═════════ */
  let map = null, layer = null;
  const markers = new Map();          // report number → Leaflet marker
  function initMap() {
    if (!window.L) return;
    map = L.map('map', { zoomControl:false, scrollWheelZoom:false, minZoom:9, maxZoom:19 })
      .setView([42.69, 26.33], 11);   // the whole municipality first
    CS.tiles(map);
    layer = L.layerGroup().addTo(map);
    // the map fills the screen: the mouse wheel scrolls the page until the visitor clicks the map
    map.on('click focus', () => map.scrollWheelZoom.enable());
    stage.addEventListener('mouseleave', () => map.scrollWheelZoom.disable());
    // measure the map again once the page has its final size, and after every fly, so no tiles are left out
    const fix = () => map.invalidateSize({ pan:false });
    addEventListener('load', fix);
    if (document.fonts) document.fonts.ready.then(fix);
    map.on('zoomend moveend', () => requestAnimationFrame(fix));
    map.on('zoomend', drawMap);
    map.on('moveend', renderView);
    new ResizeObserver(fix).observe($('#map'));
  }
  // pins: deep green for open reports, grey for resolved and closed, black for the chosen one
  function markerIcon(r, selected, extra = '') {
    const done = GROUP[r.out_status] === 'g3';
    return L.divIcon({ className:'pin-wrap' + (selected ? ' sel' : '') + extra, iconSize:[36, 44], iconAnchor:[18, 42],
      html:`<span class="pin${done ? ' done' : ''}"><span class="pin-i">${PUB.icon(r.out_category)}</span></span>` });
  }
  // hover card: title, status, category and how long ago (all text goes in as text, SEC-5)
  function tipFor(r) {
    const box = el('div');
    box.append(el('b', null, r.out_title));
    const row = el('span', 'tip-row');
    const st = el('i', 'tip-st' + (GROUP[r.out_status] === 'g3' ? ' done' : ''), CS.t('s_' + r.out_status));
    const days = Math.floor((Date.now() - new Date(r.out_created_at)) / 864e5);
    row.append(st, `${PUB.catName(r.out_category)} · ${CS.ago(days)}`);
    box.append(row);
    return box;
  }
  // nearby reports are grouped into one circle with a number; from zoom 16 every report has its own pin
  const GROUP_PX = 46, NO_GROUPS_FROM = 16;
  function groups(list) {
    const z = map.getZoom();
    if (z >= NO_GROUPS_FROM) return list.map(r => [r]);
    const out = [];
    list.forEach(r => {
      const pt = map.project([r.out_lat, r.out_lng], z);
      const g = r.out_number === selectedNo ? null : out.find(x => !x.sel && x.c.distanceTo(pt) < GROUP_PX);
      if (g) { g.items.push(r); g.c = g.c.multiplyBy(g.items.length - 1).add(pt).divideBy(g.items.length); }
      else out.push({ c:pt, items:[r], sel:r.out_number === selectedNo });
    });
    return out.map(g => g.items);
  }
  let shownKeys = new Set(), popNo = null;
  function drawMap() {
    if (!map) return;
    layer.clearLayers(); markers.clear();
    const now = new Set();
    const fresh = key => { now.add(key); return shownKeys.has(key) ? '' : ' enter'; };
    groups(points.filter(onLayer)).forEach(items => {
      if (items.length > 1) {
        const enter = fresh('g' + items.map(r => r.out_number).sort().join(','));
        const b = L.latLngBounds(items.map(r => [r.out_lat, r.out_lng]));
        const n = items.length, size = n < 10 ? 40 : n < 50 ? 46 : 54;
        const m = L.marker(b.getCenter(), { keyboard:true, title:CS.t('cluster')(n),
          icon:L.divIcon({ className:'grp-wrap' + enter, iconSize:[size, size], iconAnchor:[size / 2, size / 2], html:`<span class="grp">${n}</span>` }) });
        const zoomIn = () => {
          const small = map.project(b.getNorthEast()).distanceTo(map.project(b.getSouthWest())) < 20;
          // a short, smooth camera move into the group
          if (reduce) { if (small) map.setView(b.getCenter(), Math.min(map.getZoom() + 2, NO_GROUPS_FROM), { animate:false }); else map.fitBounds(b.pad(0.35), { maxZoom:NO_GROUPS_FROM, animate:false }); }
          else if (small) map.flyTo(b.getCenter(), Math.min(map.getZoom() + 2, NO_GROUPS_FROM), { duration:.6, easeLinearity:.35 });
          else map.flyToBounds(b.pad(0.35), { maxZoom:NO_GROUPS_FROM, duration:.6, easeLinearity:.35 });
        };
        m.on('click', e => { L.DomEvent.stopPropagation(e); zoomIn(); });
        m.on('keypress', e => { if (e.originalEvent.key === 'Enter' || e.originalEvent.key === ' ') zoomIn(); });
        m.addTo(layer);
        return;
      }
      const r = items[0], sel = r.out_number === selectedNo;
      const extra = fresh('p' + r.out_number) + (sel && popNo === r.out_number ? ' pop' : '');
      const m = L.marker([r.out_lat, r.out_lng], { icon:markerIcon(r, sel, extra), title:r.out_title, keyboard:true, zIndexOffset:sel ? 1000 : 0 });
      if (matchMedia('(hover:hover)').matches) m.bindTooltip(tipFor(r), { direction:'right', offset:[14, -26], className:'mk-tip', opacity:1 });
      const open = () => openReport(r.out_number);
      m.on('click', e => { L.DomEvent.stopPropagation(e); open(); });
      m.on('keypress', e => { if (e.originalEvent.key === 'Enter' || e.originalEvent.key === ' ') open(); });
      m.addTo(layer);
      markers.set(r.out_number, m);
    });
    shownKeys = now; popNo = null;
  }
  function markSelected(n) { if (n !== selectedNo) popNo = n; selectedNo = n; drawMap(); }

  // numbers for the part of the map on the screen (category, period and search apply; layers don't, so nothing hides a count)
  function renderView() {
    const b = map ? map.getBounds() : null;
    const vis = b ? points.filter(r => b.contains([r.out_lat, r.out_lng])) : points;
    const n = { g1:0, g2:0, g3:0 };
    vis.forEach(r => { n[GROUP[r.out_status] || 'g1']++; });
    const fmt = x => sb ? x.toLocaleString(loc()) : '—';
    $$('.v-all').forEach(e => { e.textContent = fmt(vis.length); });
    $$('.v-new').forEach(e => { e.textContent = fmt(n.g1); });
    $$('.v-done').forEach(e => { e.textContent = fmt(n.g3); });
    renderLayers(n);
  }

  /* ═════════ Points ═════════ */
  async function loadPoints(fit) {
    if (!sb) return;
    const my = ++pointsSeq;
    const { data, error } = await sb.rpc('public_map_points', filters());
    if (my !== pointsSeq) return;
    if (error) { console.warn('[CallSliven] public_map_points:', error); points = []; drawMap(); renderView(); setNote('eLoad'); return; }
    points = data || [];
    drawMap(); renderView();
    setNote(points.filter(onLayer).length ? null : (filtered() ? 'empty' : 'none'));
    if (fit && points.length && map) {
      const b = L.latLngBounds(points.map(r => [r.out_lat, r.out_lng]));
      map.flyToBounds(b.pad(0.25), { maxZoom:16, duration:reduce ? 0 : 1.2, animate:!reduce });
    }
    if (!introDone) intro();
  }
  function setNote(key) {
    noteKey = key;
    const n = $('#m-note');
    n.hidden = !key;
    if (!key) return;
    n.textContent = '';
    if (key === 'eLoad') { n.textContent = CS.t('eLoad'); return; }
    n.append(el('b', null, CS.t(key + 'T')), CS.t(key + 'X'));
  }

  /* where to put the centre so a report lands in the free part of the map:
     phones: a little lower than the middle (the search and the categories are on top);
     desktop: to the right of the panel when it is open */
  function centreFor(ll, z) {
    if (!map) return ll;
    const off = isPhone() ? L.point(0, -50)
      : (!$('#cp') || $('#cp').classList.contains('folded')) ? L.point(-40, 0) : L.point(-190, 0);
    return map.unproject(map.project(ll, z).add(off), z);
  }

  /* first visit: from the whole municipality to the newest report; ?n= opens that report directly */
  function intro() {
    introDone = true;
    const want = +(new URLSearchParams(location.search).get('n') || 0);
    if (want) {
      const p = points.find(x => x.out_number === want);
      if (p && map) map.setView(centreFor([p.out_lat, p.out_lng], 16), 16, { animate:false });
      openReport(want, { push:false });
      return;
    }
    const r = points[0];             // public_map_points returns the newest first
    if (!r || !map) return;
    markSelected(r.out_number);
    setTimeout(() => {
      const c = centreFor([r.out_lat, r.out_lng], 16);
      if (reduce) map.setView(c, 16, { animate:false });
      else map.flyTo(c, 16, { duration:2.4, easeLinearity:.2 });
    }, 600);
  }

  /* ═════════ One report (detail) ═════════
     Opens over the map; the main map is not moved, so closing returns to exactly the same place and zoom. */
  let dMap = null, dLayer = null, current = null, openedByUs = false, lastFocus = null;
  function initDetailMap() {
    if (dMap || !window.L) return;
    dMap = L.map('dt-map', { zoomControl:false, scrollWheelZoom:true, minZoom:12, maxZoom:19, attributionControl:true });
    CS.tiles(dMap);
    dLayer = L.layerGroup().addTo(dMap);
    $('#dt-zin').addEventListener('click', () => dMap.zoomIn());
    $('#dt-zout').addEventListener('click', () => dMap.zoomOut());
  }
  function drawDetailMap(r) {
    if (!dMap) return;
    dMap.invalidateSize({ pan:false });
    dMap.setView([r.out_lat, r.out_lng], 17, { animate:false });
    dLayer.clearLayers();
    // the other reports nearby as quiet dots, the chosen one big and green
    points.forEach(p => {
      if (p.out_number === r.out_number) return;
      L.marker([p.out_lat, p.out_lng], { interactive:false, keyboard:false,
        icon:L.divIcon({ className:'dmk-wrap', iconSize:[24, 24], iconAnchor:[12, 12], html:`<span class="dmk">${PUB.icon(p.out_category)}</span>` }) }).addTo(dLayer);
    });
    L.marker([r.out_lat, r.out_lng], { interactive:false, keyboard:false, zIndexOffset:1000,
      icon:L.divIcon({ className:'dmk-wrap', iconSize:[54, 54], iconAnchor:[27, 27], html:`<span class="dmk sel">${PUB.icon(r.out_category)}</span>` }) }).addTo(dLayer);
  }

  let leaveTok = 0;
  const CLOSE_MS = 200;            // the same as the closing animation in home.css
  function showDetail() {
    leaveTok++; detail.classList.remove('closing');    // opened again while it was closing: stay open
    if (!detail.hidden) return;
    lastFocus = document.activeElement;
    detail.hidden = false;
    document.body.classList.add('dt-open');
    initDetailMap();
  }
  function hideDetail() {
    reportSeq++;
    current = null;
    document.body.classList.remove('dt-open');
    const tok = ++leaveTok;
    if (detail.hidden) detail.hidden = true;           // with reduced motion the closing is a plain fade (home.css)
    else {
      detail.classList.add('closing');
      setTimeout(() => { if (tok !== leaveTok) return; detail.classList.remove('closing'); detail.hidden = true; }, CLOSE_MS);
    }
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll:true });
  }
  const urlFor = n => { const u = new URL(location.href); if (n) u.searchParams.set('n', n); else u.searchParams.delete('n'); return u.pathname + u.search; };

  async function openReport(n, { push = true } = {}) {
    if (push) { history.pushState({ n }, '', urlFor(n)); openedByUs = true; }
    const my = ++reportSeq;
    markSelected(n);
    showDetail();
    $('#dt-load').hidden = false; $('#dt-load-text').textContent = CS.t('loading');
    $('#dt-topno').textContent = CS.t('reportNo')(n);
    const { data, error } = await sb.rpc('get_public_report', { p_number:n });
    if (my !== reportSeq) return;
    if (error) { console.warn('[CallSliven] get_public_report:', error); $('#dt-load-text').textContent = CS.t('eReport'); return; }
    const r = Array.isArray(data) ? data[0] : data;
    if (!r) { $('#dt-load-text').textContent = CS.t('notFound'); return; }
    current = r;
    if (r.out_number !== n) {         // a duplicate opens its main report
      markSelected(r.out_number);
      history.replaceState({ n:r.out_number }, '', urlFor(r.out_number));
    }
    $('#dt-load').hidden = true;
    renderDetail();
    drawDetailMap(r);
    $('#dt-title').focus({ preventScroll:true });
  }
  // Opened from the Reports page (index.html?n=…&from=reports): the back arrow, ✕ and Esc return there.
  // reports.js keeps the exact Reports address (filters included) in sessionStorage; when that page is the one
  // we came from, history.back() also keeps its scroll position, otherwise it is opened again.
  const FROM_REPORTS = new URLSearchParams(location.search).get('from') === 'reports';
  function backToReports() {
    let back = null;
    try { back = sessionStorage.getItem('cs_back_reports'); sessionStorage.removeItem('cs_back_reports'); } catch (e) {}
    if (back && document.referrer === back && history.length > 1) history.back();
    else location.href = back || 'reports.html';
  }
  if (FROM_REPORTS) {
    // "Back to the map" becomes "Back to the reports"
    $$('[data-i18n="toMapLong"]').forEach(el => { el.dataset.i18n = 'toReportsLong'; });
    $$('[data-i18n="toMap"]').forEach(el => { el.dataset.i18n = 'toReports'; });
    $$('[data-i18n-aria="toMapLong"]').forEach(el => { el.dataset.i18nAria = 'toReportsLong'; });
  }

  // ✕, Esc, "Back to the map": go back in history if we added the entry, so Back and ✕ behave the same
  function closeReport() {
    if (detail.hidden) return;
    if (FROM_REPORTS) { backToReports(); return; }
    if (openedByUs && history.state && history.state.n) { history.back(); return; }
    history.replaceState(null, '', urlFor(null));
    hideDetail();
  }
  addEventListener('popstate', e => {
    const n = e.state && e.state.n;
    if (n) { openReport(n, { push:false }); openedByUs = true; }
    else { openedByUs = false; hideDetail(); }
  });

  function renderDetail() {
    const r = current; if (!r) return;
    // everything from the database goes in as text (SEC-5)
    $('#dt-topno').textContent = CS.t('reportNo')(r.out_number);
    $('#dt-cat').innerHTML = PUB.icon(r.out_category);
    $('#dt-catname').textContent = PUB.catName(r.out_category);
    $('#dt-sub').textContent = PUB.subName(r.out_subcategory);
    const st = $('#dt-st');
    st.textContent = CS.t('s_' + r.out_status);
    st.classList.toggle('closed', r.out_status === 'closed');
    $('#dt-no').textContent = CS.t('reportNo')(r.out_number);
    $('#dt-date').textContent = CS.t('submitted')(dateLong(r.out_created_at));

    // the address: street part in bold, the town below (the public address is already approximate)
    const addr = (r.out_address || '').split(',').map(s => s.trim()).filter(Boolean);
    $('#dt-addr').textContent = addr.length ? addr.slice(0, -1).join(', ') || addr[0] : CS.t('noAddr');
    $('#dt-place').textContent = addr.length > 1 ? addr[addr.length - 1] : '';

    $('#dt-title').textContent = r.out_title;
    $('#dt-desc').textContent = r.out_description || '';

    // status: step i of 4; a closed report ends the line
    const closed = r.out_status === 'closed';
    const step = closed ? 4 : Math.max(1, ORDER.indexOf(r.out_status) + 1);
    $('#dt-step').textContent = closed ? CS.t('s_closed') : CS.t('stepOf')(step, 4);
    const bar = $('#dt-bar');
    bar.style.width = '0';
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = (step / 4 * 100) + '%'; }));
    const last = $('#dt-last'); last.textContent = CS.t('lastChange') + ' ';
    last.append(el('b', null, dateShort(r.out_last_update || r.out_created_at)));
    const more = Number(r.out_more_count) || 0;
    $('#dt-more').innerHTML = more ? CS.t('sameMore')(more) : '';     // only a number goes in here

    // timeline: the public events (status, date and time, public note), then the steps still ahead
    const tl = $('#dt-tl'); tl.innerHTML = '';
    const events = r.out_events || [];
    const finished = r.out_status === 'resolved' || closed;
    events.forEach((e, i) => {
      const isLast = i === events.length - 1;
      const li = el('li');
      const txt = el('div');
      txt.append(el('b', null, CS.t('s_' + e.status)));
      const t = el('time', null, dateShort(e.at)); t.dateTime = e.at; txt.append(t);
      li.append(el('i'), txt, el('em', null, isLast && !finished ? CS.t('now') : CS.t('done')));
      if (e.note) li.append(el('span', 'note', e.note));
      tl.append(li);
    });
    if (!finished) ORDER.slice(ORDER.indexOf(r.out_status) + 1).forEach(s => {
      const li = el('li', 'next'); const txt = el('div');
      txt.append(el('b', null, CS.t('s_' + s)), el('time', null, '—'));
      li.append(el('i'), txt, el('em'));
      tl.append(li);
    });
  }

  /* share: the phone's share sheet where there is one, otherwise copy the link */
  const shareUrl = () => { const u = new URL(location.href); u.search = ''; if (current) u.searchParams.set('n', current.out_number); return u.href; };
  let toastTimer;
  function toast(key) {
    const t = $('#dt-toast'); t.textContent = CS.t(key); t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(shareUrl()); toast('copied'); }
    catch (e) { toast('copyFail'); }
  }
  async function share() {
    if (navigator.share && current) {
      try { await navigator.share({ title:current.out_title, url:shareUrl() }); } catch (e) { /* cancelled */ }
    } else copyLink();
  }
  $$('.dt-share').forEach(b => b.addEventListener('click', share));
  $$('.dt-copy').forEach(b => b.addEventListener('click', copyLink));
  $$('[data-close]').forEach(b => b.addEventListener('click', closeReport));
  $('#dt-veil').addEventListener('click', closeReport);
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !detail.hidden) { if (!detail.classList.contains('closing')) closeReport(); return; }
    // keep the keyboard inside the open detail
    if (e.key === 'Tab' && !detail.hidden) {
      const f = $$('button, a[href], [tabindex="0"]', detail).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      return;
    }
    // "/" jumps to the search, as on many map sites
    if (e.key === '/' && detail.hidden && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
  });

  /* ═════════ Statistics (033) ═════════ */
  // the pill top right: the whole municipality, without the filters
  async function loadStats() {
    if (!sb) return;
    const my = ++statsSeq;
    const { data, error } = await sb.rpc('public_stats', { p_category_id:null, p_from:null });
    if (my !== statsSeq) return;
    if (error) { console.warn('[CallSliven] public_stats:', error); stats = null; renderStats(); return; }
    stats = Array.isArray(data) ? data[0] : data;
    renderStats();
  }
  function renderStats() {
    const pill = $('#m-pill');
    pill.hidden = !stats;
    if (!stats) return;
    const f = x => Number(x).toLocaleString(loc());
    $('#pill-text').innerHTML = CS.t('pill')(f(stats.out_total), f(stats.out_resolved), Number(stats.out_total), Number(stats.out_resolved));    // numbers only, from the database
  }

  /* ═════════ Filters: categories, period, status ═════════ */
  function chip(label, icon, pressed, onClick, cls = '') {
    const b = el('button', 'chip' + (cls ? ' ' + cls : ''));
    b.type = 'button'; b.setAttribute('aria-pressed', pressed);
    b.innerHTML = icon || ''; b.append(label);
    b.addEventListener('click', onClick);
    return b;
  }
  function renderFilters() {
    const box = $('#filters'); box.innerHTML = '';
    box.append(chip(CS.t('all'), I_ALL, !state.cat, () => { state.cat = ''; reload(); }));
    // the chosen category always stays visible, even when the list is folded
    const shown = catsOpen ? cats : cats.filter((c, i) => i < SHOWN_CATS || String(c.id) === state.cat);
    shown.forEach(c => box.append(chip(PUB.catName(c.name), PUB.icon(c.name), String(c.id) === state.cat,
      () => { state.cat = String(c.id) === state.cat ? '' : String(c.id); reload(); })));
    const hiddenN = cats.length - shown.length;
    if (catsOpen || hiddenN > 0) {
      const m = chip(catsOpen ? CS.t('fewer') : CS.t('moreCats')(hiddenN), '', false, () => { catsOpen = !catsOpen; renderFilters(); }, 'more');
      m.removeAttribute('aria-pressed'); m.setAttribute('aria-expanded', catsOpen);
      if (!catsOpen) m.setAttribute('aria-label', CS.t('moreCatsLabel')(hiddenN));
      box.append(m);
    }
    box.append(chip(CS.t('last30'), I_CLOCK, state.recent, () => { state.recent = !state.recent; reload(); }));
  }
  // layers: switch a group of statuses on or off (the count is for the visible part of the map)
  let lastCounts = { g1:0, g2:0, g3:0 };
  function renderLayers(n = lastCounts) {
    lastCounts = n;
    const ul = $('#layers'); ul.innerHTML = '';
    [['g1', 'lNew'], ['g2', 'lProg'], ['g3', 'lDone']].forEach(([g, key]) => {
      const li = el('li', 'ly ' + g);
      const b = el('button'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', state.layers[g]);
      b.append(el('i', 'ly-dot'), el('span', 'ly-name', CS.t(key)), el('span', 'ly-n', (n[g] || 0).toLocaleString(loc())), el('span', 'ly-sw'));
      b.addEventListener('click', () => {
        state.layers[g] = !state.layers[g];
        drawMap(); renderLayers();
        setNote(points.filter(onLayer).length ? null : (filtered() ? 'empty' : 'none'));
      });
      li.append(b); ul.append(li);
    });
  }
  function reload(fit = false, withStats = false) {
    renderFilters();
    loadPoints(fit);
    if (withStats) loadStats();
  }

  /* search: the map shows only matching reports and zooms to them */
  let qTimer;
  $('#q').addEventListener('input', e => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = e.target.value; loadPoints(!!state.q.trim()); }, 350);
  });
  $('#search-form').addEventListener('submit', e => {
    e.preventDefault(); clearTimeout(qTimer);
    state.q = $('#q').value; loadPoints(!!state.q.trim());
  });

  $('#zoom-in').addEventListener('click', () => map && map.zoomIn());
  $('#zoom-out').addEventListener('click', () => map && map.zoomOut());

  /* my location: only inside the municipality */
  let meDot = null;
  on('#locate', 'click', () => {
    if (!navigator.geolocation || !window.isSecureContext) return toast('locOff');
    navigator.geolocation.getCurrentPosition(pos => {
      const ll = [pos.coords.latitude, pos.coords.longitude];
      if (!L.latLngBounds(AREA).contains(ll)) return toast('locFar');
      if (meDot) meDot.remove();
      meDot = L.circleMarker(ll, { radius:7, weight:3, color:'#fff', fillColor:'#2F6FDE', fillOpacity:1, interactive:false }).addTo(map);
      const c = centreFor(ll, 16);
      if (reduce) map.setView(c, 16, { animate:false }); else map.flyTo(c, 16, { duration:.9, easeLinearity:.3 });
    }, () => toast('locOff'), { enableHighAccuracy:true, timeout:15000, maximumAge:60000 });
  });

  /* "Report a problem at this place": the centre of the map goes into the draft of the submit form
     (the same sessionStorage draft submit.js keeps), so the marker is already there on step 2 */
  on('#cp-here', 'click', e => {
    if (!map) return;
    e.preventDefault();
    const c = map.getCenter();
    if (!L.latLngBounds(AREA).contains(c)) { location.href = 'submit.html'; return; }
    const KEY = 'cs_submit_draft';
    try {
      let d = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (!d || !d.key || Date.now() - d.keyAt > 24 * 3600e3) {
        d = crypto.randomUUID ? { step:1, cat:null, sub:null, title:'', desc:'', key:crypto.randomUUID(), keyAt:Date.now() } : null;
      }
      if (d) { Object.assign(d, { lat:+c.lat.toFixed(6), lng:+c.lng.toFixed(6), confirmed:false }); sessionStorage.setItem(KEY, JSON.stringify(d)); }
    } catch (err) {}
    location.href = 'submit.html';
  });

  /* the panel can fold away, so the whole map is free */
  // folded, it comes back with the "Map" icon in the rail (we are already on the map page)
  const setPanel = open => {
    $('#cp').classList.toggle('folded', !open);
    $('#cp-fold').setAttribute('aria-expanded', open);
    const rm = $('#rail-map'); if (rm) rm.setAttribute('aria-expanded', open);
    if (open) $('#cp-fold').focus(); else if (rm) rm.focus();
  };
  on('#cp-fold', 'click', () => setPanel(false));
  on('#rail-map', 'click', e => { e.preventDefault(); setPanel($('#cp').classList.contains('folded')); });

  /* the rail stays put while the page scrolls, and slides up just enough to stop above the footer */
  const rail = $('#rail'), foot = $('.footer');
  let railTick = false;
  const fitRail = () => {
    railTick = false;
    if (!rail || !foot) return;
    const lift = Math.max(0, innerHeight - foot.getBoundingClientRect().top);
    rail.style.transform = lift ? `translateY(${-lift}px)` : '';
  };
  const onScrollRail = () => { if (!railTick) { railTick = true; requestAnimationFrame(fitRail); } };
  addEventListener('scroll', onScrollRail, { passive:true });
  addEventListener('resize', onScrollRail);
  fitRail();

  /* phone menu (floating glass sheet) */
  const sheet = $('#msheet');
  let sheetFrom = null;
  const openSheet = () => { sheetTok++; sheet.classList.remove('closing'); sheetFrom = document.activeElement; sheet.hidden = false; document.body.classList.add('ms-open'); requestAnimationFrame(() => $('.ms-x', sheet).focus()); };
  let sheetTok = 0;
  const closeSheet = () => {
    if (!sheet || sheet.hidden || sheet.classList.contains('closing')) return;
    document.body.classList.remove('ms-open');
    if (sheetFrom) sheetFrom.focus();
    const tok = ++sheetTok;
    sheet.classList.add('closing');
    setTimeout(() => { if (tok !== sheetTok) return; sheet.classList.remove('closing'); sheet.hidden = true; }, 200);
  };
  on('#m-menu', 'click', openSheet);
  if (sheet) $$('[data-ms-close]', sheet).forEach(b => b.addEventListener('click', closeSheet));
  if (sheet) sheet.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const f = $$('a[href], button', $('.ms-panel', sheet)).filter(x => x.offsetParent !== null);
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  addEventListener('resize', () => { if (!isPhone()) closeSheet(); });

  /* who is logged in: the rail and the sheet show the person's initials and their own links.
     common.js fills CS.user; the database still checks every right. */
  const USER_ICO = $('#rail-av') ? $('#rail-av').innerHTML : '';
  function renderMe(u) {
    if (!$('#rail-user') || !$('#ms-user')) return;
    const staff = !!u && (u.role === 'admin' || u.role === 'super_admin');
    $$('.u-only').forEach(x => { x.hidden = !u; });
    $$('.staff-only').forEach(x => { x.hidden = !staff; });
    const ru = $('#rail-user'), av = $('#rail-av'), tip = $('#rail-user-tip'), mu = $('#ms-user'), ms = $('span', mu);
    if (!u) {
      ru.href = 'auth.html#login'; ru.classList.remove('in');
      av.innerHTML = USER_ICO; tip.setAttribute('data-i18n', 'login'); tip.textContent = CS.t('login');
      mu.href = 'auth.html#login'; ms.setAttribute('data-i18n', 'login'); ms.textContent = CS.t('login');
      return;
    }
    const initials = ((u.firstName || '').trim()[0] || '') + ((u.lastName || '').trim()[0] || '');
    ru.href = 'profile.html'; ru.classList.add('in');
    av.textContent = (initials || (u.email || '?')[0]).toUpperCase();
    tip.removeAttribute('data-i18n'); tip.textContent = [u.firstName, u.lastName].filter(Boolean).join(' ') || CS.t('profile');
    mu.href = 'profile.html'; ms.setAttribute('data-i18n', 'profile'); ms.textContent = CS.t('profile');
  }
  document.addEventListener('cs:user', e => renderMe(e.detail));
  { const s0 = CS.savedSession(); if (s0) { const m = s0.user.user_metadata || {}; renderMe({ email:s0.user.email, firstName:m.first_name, lastName:m.last_name, role:null }); } }

  /* ═════════ FAQ: one open at a time ═════════ */
  $$('.faq-item').forEach(item => {
    const q = $('.faq-question', item);
    q.addEventListener('click', () => {
      const open = !item.classList.contains('open');
      $$('.faq-item').forEach(o => { o.classList.remove('open'); $('.faq-question', o).setAttribute('aria-expanded', 'false'); });
      if (open) { item.classList.add('open'); q.setAttribute('aria-expanded', 'true'); }
    });
  });

  document.addEventListener('cs:lang', () => {
    renderFilters(); renderLayers(); renderStats(); renderView();
    if (CS.user) renderMe(CS.user);
    if (noteKey) setNote(noteKey);
    if (current) renderDetail();
  });

  /* ═════════ Start ═════════ */
  initMap();
  CS.start();
  CS.client().then(async client => {
    sb = client;
    const c = await sb.from('categories').select('id, name, sort_order').order('sort_order').order('name');
    if (c.error) console.warn('[CallSliven] categories:', c.error);
    cats = c.data || [];
    reload(false, true);
  }).catch(e => { console.warn('[CallSliven] client:', e); setNote('eLoad'); });
})();
