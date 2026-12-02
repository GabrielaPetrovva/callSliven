/* CallSliven — public reports: list + map (PUB-1…3). Only real data:
   list   → search_public_reports (search, category, status, place, period, sort; 20 per page, up to 50)
   map    → public_map_points (up to 500 newest points with the same filters); close pins are grouped
            (Leaflet.markercluster, PUB-1): a group shows how many reports it holds and, in its ring, the mix of statuses
   places → public_settlements (places that have public reports; the count follows the other filters, migration 032)
   Filters stay in the URL, e.g. reports.html?cat=3&status=new,in_progress&place=Кермен&period=30&sort=updated&q=дупка */
(() => {
  const { $, $$ } = CS;
  const PAGE = 20;

  CS.addStrings({
    bg: {
      pageTitle:'Сигнали <em>в Сливен</em>',
      countLine:n => n === 1 ? '<b>1</b> публичен сигнал' : `<b>${n}</b> публични сигнала`,
      countFiltered:n => `Намерени: <b>${n}</b>`,
      searchLabel:'Търсене на сигнали', searchPh:'Търси по улица или проблем',
      fCategory:'Категория', allCats:'Всички категории', fSort:'Подреждане', sortNew:'Най-нови', sortOld:'Най-стари', sortUpd:'Последно променени',
      catUnknown:'Избрана категория',
      fStatus:'Статус', allStatuses:'Всички статуси', statusMany:n => `${n} статуса`,
      fPlace:'Населено място', allPlaces:'Всички места',
      legendTip:'Покажи само сигналите с този статус',
      p7:'7 дни', p30:'30 дни', pAll:'Всички', clear:'Изчисти филтрите', activeN:n => `${n} ${n === 1 ? 'активен филтър' : 'активни филтъра'}`,
      more:'Покажи още', moreN:n => `+ още ${n} ${n === 1 ? 'сигнал' : 'сигнала'} за същото`, open:'Отвори сигнала',
      clusterTip:n => `${n} сигнала на това място. Кликни, за да приближиш.`,
      approx:'Местата са показани приблизително.', showMap:'Карта', showList:'Списък',
      noneT:'Още няма публични сигнали', noneX:'Когато граждани подадат сигнали и те минат проверка, ще ги видиш тук и на картата.',
      emptyT:'Няма сигнали по тези филтри', emptyX:'Опитай друга категория, статус, място или период, или изчисти филтрите.',
      eLoad:'Сигналите не се заредиха. Провери интернета си и презареди страницата.', mapFail:'Картата не можа да се зареди.', docTitle:'Сигнали',
      eCats:'Категориите не се заредиха, затова менюто „Категория“ е празно. Презареди страницата, за да избереш категория.'
    },
    en: {
      pageTitle:'Reports <em>in Sliven</em>',
      countLine:n => n === 1 ? '<b>1</b> public report' : `<b>${n}</b> public reports`,
      countFiltered:n => `Found: <b>${n}</b>`,
      searchLabel:'Search reports', searchPh:'Search by street or problem',
      fCategory:'Category', allCats:'All categories', fSort:'Sort', sortNew:'Newest first', sortOld:'Oldest first', sortUpd:'Recently updated',
      catUnknown:'Chosen category',
      fStatus:'Status', allStatuses:'All statuses', statusMany:n => `${n} statuses`,
      fPlace:'Town or village', allPlaces:'All places',
      legendTip:'Show only reports with this status',
      p7:'7 days', p30:'30 days', pAll:'All', clear:'Clear filters', activeN:n => `${n} active ${n === 1 ? 'filter' : 'filters'}`,
      more:'Show more', moreN:n => `+ ${n} more ${n === 1 ? 'report' : 'reports'} about the same`, open:'Open report',
      clusterTip:n => `${n} reports in this area. Click to zoom in.`,
      approx:'Locations are shown approximately.', showMap:'Map', showList:'List',
      noneT:'No public reports yet', noneX:'When citizens submit reports and they pass review, you will see them here and on the map.',
      emptyT:'No reports match these filters', emptyX:'Try another category, status, place or period, or clear the filters.',
      eLoad:"Reports didn't load. Check your internet and reload the page.", mapFail:"The map couldn't load.", docTitle:'Reports',
      eCats:"Categories didn't load, so the Category menu is empty. Reload the page to choose a category."
    }
  });

  const state = { q:'', cat:'', st:[], place:'', period:'all', sort:'newest' };
  let sb = null, cats = [], catsFailed = false, places = [], items = [], total = 0, offset = 0, seq = 0;

  /* ═════════ URL ⇄ state ═════════ */
  function readUrl() {
    const p = new URLSearchParams(location.search);
    state.q = (p.get('q') || '').slice(0, 100);
    state.cat = /^\d+$/.test(p.get('cat') || '') ? p.get('cat') : '';
    state.st = [...new Set((p.get('status') || '').split(',').filter(s => PUB.STATUSES.includes(s)))];
    state.place = (p.get('place') || '').trim().slice(0, 60);
    state.period = ['7', '30'].includes(p.get('period')) ? p.get('period') : 'all';
    state.sort = ['oldest', 'updated'].includes(p.get('sort')) ? p.get('sort') : 'newest';
  }
  function writeUrl() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.cat) p.set('cat', state.cat);
    if (state.st.length) p.set('status', state.st.join(','));
    if (state.place) p.set('place', state.place);
    if (state.period !== 'all') p.set('period', state.period);
    if (state.sort !== 'newest') p.set('sort', state.sort);
    const qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }
  const fromDate = () => {
    if (state.period === 'all') return null;
    const d = new Date(Date.now() - (+state.period) * 864e5);
    return d.toISOString().slice(0, 10);
  };
  const filters = () => ({
    p_query:state.q.trim() || null, p_category_id:state.cat ? +state.cat : null, p_from:fromDate(), p_to:null,
    p_statuses:state.st.length ? state.st : null, p_settlement:state.place || null
  });
  const activeCount = () => (state.q.trim() ? 1 : 0) + (state.cat ? 1 : 0) + (state.st.length ? 1 : 0)
    + (state.place ? 1 : 0) + (state.period !== 'all' ? 1 : 0);

  /* ═════════ Controls ═════════ */
  const catIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>';
  const sortIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>';
  const statusIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>';
  const placeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>';
  const ddCat = CS.dropdown($('#dd-cat'), { icon:catIcon, label:() => CS.t('fCategory'), value:'', isActive:v => !!v,
    onChange:v => { state.cat = v; reload(); } });
  const ddStatus = CS.dropdown($('#dd-status'), { icon:statusIcon, label:() => CS.t('fStatus'), value:[], multi:true,
    isActive:v => v.length > 0, many:n => CS.t('statusMany')(n),
    onChange:v => { state.st = PUB.STATUSES.filter(s => v.includes(s)); reload(); } });
  // the place itself doesn't change the place counts, so they are not reloaded here
  const ddPlace = CS.dropdown($('#dd-place'), { icon:placeIcon, label:() => CS.t('fPlace'), value:'', isActive:v => !!v,
    onChange:v => { state.place = v; reload(true, false); } });
  const ddSort = CS.dropdown($('#dd-sort'), { icon:sortIcon, label:() => CS.t('fSort'), value:'newest',
    onChange:v => { state.sort = v; reload(false, false); } });

  // shown when the categories didn't load (the list itself may still work)
  const catErr = Object.assign(document.createElement('div'), { className:'alert-box', hidden:true });
  catErr.setAttribute('role', 'alert');
  $('#error').before(catErr);

  function renderCats() {
    const opts = cats.map(c => ({ value:String(c.id), label:PUB.catName(c.name), icon:`<span class="dd-ico">${PUB.icon(c.name)}</span>` }));
    // categories didn't load but the URL has one: the filter still works on the server, so keep it visible
    if (catsFailed && state.cat && !opts.some(o => o.value === state.cat)) opts.push({ value:state.cat, label:CS.t('catUnknown') });
    ddCat.update([{ value:'', label:CS.t('allCats') }, ...opts], state.cat);
    catErr.hidden = !catsFailed;
    catErr.textContent = catsFailed ? CS.t('eCats') : '';
  }
  function renderPlaces() {
    ddPlace.update([{ value:'', label:CS.t('allPlaces') },
      ...places.map(p => ({ value:p.name, label:p.name, meta:p.count }))], state.place);
    $('#dd-place').hidden = !places.length && !state.place;
  }
  function renderControls() {
    renderCats();
    ddStatus.update([{ value:'', label:CS.t('allStatuses') },
      ...PUB.STATUSES.map(s => ({ value:s, label:CS.t('s_' + s), icon:`<span class="dd-dot" style="--c:${PUB.COLORS[s]}"></span>` }))], [...state.st]);
    renderPlaces();
    ddSort.update([['newest', 'sortNew'], ['oldest', 'sortOld'], ['updated', 'sortUpd']].map(([v, k]) => ({ value:v, label:CS.t(k) })), state.sort);
    $$('#period button').forEach(b => b.classList.toggle('active', b.dataset.period === state.period));
    movePill();
    const n = activeCount();
    $('#active-bar').hidden = !n;
    $('#active-text').textContent = n ? CS.t('activeN')(n) : '';
    renderLegend();
  }
  // the map legend doubles as a quick status filter
  function renderLegend() {
    const legend = $('#legend');
    legend.innerHTML = '';
    PUB.STATUSES.forEach(s => {
      const b = document.createElement('button'), i = document.createElement('i');
      b.type = 'button'; b.dataset.status = s; b.title = CS.t('legendTip');
      b.setAttribute('aria-pressed', state.st.includes(s));
      b.classList.toggle('off', state.st.length > 0 && !state.st.includes(s));
      i.style.setProperty('--c', PUB.COLORS[s]);
      b.append(i, CS.t('s_' + s));
      legend.append(b);
    });
  }
  $('#legend').addEventListener('click', e => {
    const b = e.target.closest('button[data-status]'); if (!b) return;
    const s = b.dataset.status;
    state.st = state.st.includes(s) ? state.st.filter(x => x !== s) : PUB.STATUSES.filter(x => x === s || state.st.includes(x));
    reload();
  });
  const seg = $('#period');
  const pill = Object.assign(document.createElement('span'), { className:'seg-pill' });
  seg.prepend(pill);
  function movePill() {
    const b = $('button.active', seg); if (!b) return;
    pill.style.width = b.offsetWidth + 'px';
    pill.style.transform = `translateX(${b.offsetLeft - 4}px)`;
    pill.style.left = '4px';
  }

  /* ═════════ Places: every place with public reports; the count follows the other filters (032) ═════════ */
  let placeSeq = 0;
  async function loadPlaces() {
    const my = ++placeSeq;
    const f = filters();
    const { data, error } = await sb.rpc('public_settlements', {
      p_query:f.p_query, p_category_id:f.p_category_id, p_from:f.p_from, p_to:f.p_to, p_statuses:f.p_statuses
    });
    if (my !== placeSeq) return false;
    if (error) { console.warn('[CallSliven] public_settlements:', error); return false; }   // keep the last list
    places = (data || []).map(r => ({ name:r.out_settlement, count:Number(r.out_count) }));
    renderPlaces();
    return true;
  }

  /* ═════════ List ═════════ */
  function card(r, i) {
    const li = document.createElement('li');
    li.className = 'rcard'; li.dataset.n = r.out_number; li.style.setProperty('--i', Math.min(i, 10));
    li.innerHTML = `<span class="r-ico">${PUB.icon(r.out_category)}</span><h2><a></a></h2><span class="r-sub"></span><div class="r-meta"></div>`;
    const a = $('h2 a', li); a.href = `report.html?number=${r.out_number}`; a.textContent = r.out_title;
    li.insertBefore(PUB.pill(r.out_status), $('.r-sub', li));
    // category and subcategory follow the chosen language; what the citizen wrote stays as written
    $('.r-sub', li).textContent = PUB.catLine(r.out_category, r.out_subcategory);
    const meta = $('.r-meta', li);
    const m = (svg, text) => { const s = document.createElement('span'); s.className = 'm'; s.innerHTML = svg; s.append(text); meta.append(s); };
    if (r.out_address) m('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>', r.out_address);
    m('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>', PUB.ago(r.out_created_at));
    const id = document.createElement('span'); id.className = 'r-id'; id.textContent = '#' + r.out_number; meta.append(id);
    if (r.out_more_count > 0) { const x = document.createElement('span'); x.className = 'r-more'; x.textContent = CS.t('moreN')(r.out_more_count); meta.append(x); }
    return li;
  }
  function renderList() {
    const list = $('#list'); list.innerHTML = '';
    items.forEach((r, i) => list.append(card(r, i)));
    $('#count-line').innerHTML = activeCount() ? CS.t('countFiltered')(total) : (total ? CS.t('countLine')(total) : '');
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
  }
  $('#more').addEventListener('click', () => { $('#more').classList.add('loading'); $('#more').disabled = true; loadPage(false); });

  /* ═════════ Map ═════════ */
  let map = null, layer = null, mapSeq = 0, points = [];

  // PUB-1: a group of close pins. The ring shows the share of each status, in the same colours as the pins.
  function clusterIcon(cluster) {
    const kids = cluster.getAllChildMarkers(), n = kids.length;
    const count = {};
    kids.forEach(m => { const s = m.options.status || 'new'; count[s] = (count[s] || 0) + 1; });
    let from = 0;
    const stops = PUB.STATUSES.filter(s => count[s]).map(s => {
      const to = from + count[s] / n * 360;
      const part = `${PUB.COLORS[s]} ${from.toFixed(1)}deg ${to.toFixed(1)}deg`;
      from = to;
      return part;
    });
    const size = n < 10 ? 42 : n < 50 ? 50 : 58;
    return L.divIcon({
      className:'cl-wrap',
      html:`<span class="cl${n >= 10 ? ' big' : ''}" style="--s:${size}px;--ring:conic-gradient(${stops.join(',')})"><b>${n}</b></span>`,
      iconSize:[size, size]
    });
  }

  function initMap() {
    if (!window.L) { $('#map').textContent = CS.t('mapFail'); return; }
    // maxZoom is set on the map itself: the grouping needs it even before the tiles have loaded
    map = L.map('map', { scrollWheelZoom:true, maxZoom:19 }).setView([42.6822, 26.3228], 13);
    CS.tiles(map);
    // without the grouping library (it didn't load) the pins are shown one by one, as before
    layer = L.markerClusterGroup ? L.markerClusterGroup({
      maxClusterRadius:z => (z >= 16 ? 36 : 52),
      showCoverageOnHover:false,
      spiderfyOnMaxZoom:true,
      disableClusteringAtZoom:19,
      chunkedLoading:true,
      animate:!CS.reduce,
      iconCreateFunction:clusterIcon
    }) : L.featureGroup();
    layer.addTo(map);
    // a group has no text of its own: give it one for screen readers and the mouse tooltip
    if (layer.on) layer.on('animationend spiderfied unspiderfied', labelClusters);
    map.on('zoomend moveend', labelClusters);
  }
  function labelClusters() {
    $$('#map .cl-wrap').forEach(el => {
      const n = ($('b', el) || {}).textContent;
      if (!n) return;
      const t = CS.t('clusterTip')(n);
      el.setAttribute('title', t); el.setAttribute('aria-label', t); el.setAttribute('role', 'button');
    });
  }
  // draws the last loaded points; called again on a language change so the popups follow it
  function drawMap(fit) {
    if (!map) return;
    layer.clearLayers();
    const markers = points.map(r => {
      const icon = L.divIcon({ className:'pin-wrap', html:`<span class="pin" style="--c:${PUB.COLORS[r.out_status] || PUB.COLORS.new}">${PUB.icon(r.out_category)}</span>`,
        iconSize:[38, 38], iconAnchor:[19, 46], popupAnchor:[0, -44] });
      const mk = L.marker([r.out_lat, r.out_lng], { icon, keyboard:true, title:r.out_title, riseOnHover:true, status:r.out_status });
      const pop = document.createElement('div');
      const c = document.createElement('span'); c.className = 'pop-cat'; c.textContent = PUB.catName(r.out_category);
      const t = document.createElement('span'); t.className = 'pop-title'; t.textContent = r.out_title;
      const f = document.createElement('span'); f.className = 'pop-foot';
      const a = document.createElement('a'); a.className = 'pop-link'; a.href = `report.html?number=${r.out_number}`; a.textContent = CS.t('open') + ' →';
      f.append(PUB.pill(r.out_status), a); pop.append(c, t, f);
      mk.bindPopup(pop);
      return mk;
    });
    if (layer.addLayers) layer.addLayers(markers); else markers.forEach(mk => mk.addTo(layer));
    if (fit && markers.length) map.fitBounds(layer.getBounds().pad(0.2), { maxZoom:16 });
    setTimeout(labelClusters, 0);
  }
  async function loadMap(fit) {
    if (!map) return;
    const my = ++mapSeq;
    const { data, error } = await sb.rpc('public_map_points', filters());
    if (my !== mapSeq) return;
    if (error) { console.warn('[CallSliven] public_map_points:', error); points = []; drawMap(false); return; }
    points = data || [];
    drawMap(fit);
  }

  /* fit: zoom the map to the results; withPlaces: the change can alter the place counts */
  function reload(fit = true, withPlaces = true) {
    writeUrl(); renderControls(); loadPage(true); loadMap(fit);
    if (withPlaces && sb) loadPlaces();
  }

  /* ═════════ Events ═════════ */
  let qTimer;
  $('#q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value; reload(); }, 300); });
  $('#search-form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(qTimer); state.q = $('#q').value; reload(); });
  $('#period').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { state.period = b.dataset.period; reload(); } });
  const clearAll = () => { Object.assign(state, { q:'', cat:'', st:[], place:'', period:'all' }); $('#q').value = ''; reload(); };
  $('#clear').addEventListener('click', clearAll);
  $('#clear2').addEventListener('click', clearAll);

  // phone: list ⇄ map
  const toggle = $('#view-toggle');
  function renderToggle() {
    const showingMap = $('#results').classList.contains('show-map');
    toggle.setAttribute('aria-pressed', showingMap);
    $('#view-toggle-text').textContent = CS.t(showingMap ? 'showList' : 'showMap');
  }
  toggle.addEventListener('click', () => {
    $('#results').classList.toggle('show-map');
    renderToggle();
    if (map) setTimeout(() => { map.invalidateSize(); if (layer.getLayers().length) map.fitBounds(layer.getBounds().pad(0.2), { maxZoom:16 }); }, 50);
    scrollTo({ top:$('#results').offsetTop - 160, behavior:CS.reduce ? 'auto' : 'smooth' });
  });

  // keep the map just below the sticky filter bar
  const fbar = $('#filters');
  function placeMap() {
    document.documentElement.style.setProperty('--map-top', (fbar.offsetHeight + 64 + 12) + 'px');
    if (map) map.invalidateSize();
  }
  new ResizeObserver(placeMap).observe(fbar);
  addEventListener('scroll', () => fbar.classList.toggle('stuck', fbar.getBoundingClientRect().top <= 64.5), { passive:true });

  document.addEventListener('cs:lang', () => {
    document.title = CS.t('docTitle') + ' · CallSliven';
    renderControls(); renderToggle();
    if (sb) { renderList(); drawMap(false); }
    if (!$('#error').hidden) $('#error').textContent = CS.t('eLoad');
  });

  /* ═════════ Start ═════════ */
  readUrl();
  $('#q').value = state.q;
  initMap();
  CS.start();
  document.title = CS.t('docTitle') + ' · CallSliven';
  placeMap();
  CS.client().then(async client => {
    sb = client;
    const [c, placesOk] = await Promise.all([
      sb.from('categories').select('id, name, sort_order').order('sort_order').order('name'),
      loadPlaces()
    ]);
    let catDropped = false;
    if (c.error) {
      // keep ?cat= from the URL: the server still filters by it, only the menu can't show the names
      console.warn('[CallSliven] categories:', c.error);
      catsFailed = true;
    } else {
      cats = c.data || [];
      if (state.cat && !cats.some(x => String(x.id) === state.cat)) { state.cat = ''; catDropped = true; }
    }
    if (placesOk && state.place && !places.some(x => x.name === state.place)) state.place = '';
    // the places were counted with the URL filters; count again only if an unknown category was dropped
    reload(true, catDropped);
  }).catch(e => {
    console.warn('[CallSliven] client:', e);
    $('#loading').hidden = true; $('#error').textContent = CS.t('eLoad'); $('#error').hidden = false;
  });
})();
