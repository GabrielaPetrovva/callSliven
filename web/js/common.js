(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* strings shared by all pages (navigation, footer, statuses, categories) */
  const strings = {
    en: {
      skip:'Skip to content', brandSub:'Reports for Sliven Municipality',
      navReports:'Reports', navLetters:'Letters, complaints, FOI', navHelp:'Help', login:'Log in', menu:'Menu',
      ctaSubmit:'Submit a report', navMap:'Map of reports', mainNav:'Main menu', navHead:'Navigation', personal:'Personal', close:'Close',
      stNew:'New', stSent:'Sent', stProgress:'In progress', stResolved:'Resolved',
      cRoads:'Roads', cUtil:'Utilities', cEnv:'Environment', cAnimals:'Animals', cBuild:'Construction',
      cTransport:'Transport and order', cSafety:'Safety', cHealth:'Health and hygiene', cOther:'Other',
      pLow:'Low', pMedium:'Medium', pHigh:'High', pCritical:'Critical',
      footAbout:'Report everyday problems in Sliven and follow how they get fixed.', footLinks:'Quick links', footLegal:'Legal', footContact:'Contact',
      privacy:'Privacy policy', terms:'Terms of use', cookies:'Cookies',
      // the site is a diploma project, not the municipality's: no municipal address here (privacy.html §1, terms.html §1)
      addr:'<a href="mailto:privacy@callsliven.app">privacy@callsliven.app</a><br>A diploma project. Not an official website of Sliven Municipality.', call112:'Emergency? Call 112',
      myReports:'My reports', profile:'Profile', adminPanel:'Admin panel', superAdmin:'Super Admin', logout:'Log out', accountMenu:'Account menu',
      today:'today', yesterday:'yesterday', daysAgo:n => `${n} days ago`,
      cTitle:'Updated privacy policy', cText:'The privacy policy has changed. To keep using your profile, read it and confirm.',
      cVersion:'Version', cCheck:'I have read the new <a href="privacy.html" target="_blank" rel="noopener">Privacy policy</a> and accept the <a href="terms.html" target="_blank" rel="noopener">Terms of use</a>.',
      cAccept:'Accept', cTick:'Tick the box to confirm.', cErr:"It didn't save. Check the connection and try again."
    },
    bg: {
      skip:'Към съдържанието', brandSub:'Сигнали за община Сливен',
      navReports:'Сигнали', navLetters:'Писма, жалби, ЗДОИ', navHelp:'Помощ', login:'Вход', menu:'Меню',
      ctaSubmit:'Подай сигнал', navMap:'Карта на сигналите', mainNav:'Основно меню', navHead:'Навигация', personal:'Лично', close:'Затвори',
      stNew:'Нов', stSent:'Изпратен', stProgress:'В обработка', stResolved:'Решен',
      cRoads:'Пътища', cUtil:'Комунални услуги', cEnv:'Околна среда', cAnimals:'Животни', cBuild:'Строителство',
      cTransport:'Транспорт и ред', cSafety:'Безопасност', cHealth:'Здраве и хигиена', cOther:'Друго',
      pLow:'Нисък', pMedium:'Среден', pHigh:'Висок', pCritical:'Критичен',
      footAbout:'Подай сигнал за проблем в Сливен и проследи как се решава.', footLinks:'Бързи връзки', footLegal:'Правна информация', footContact:'Контакт',
      privacy:'Политика за поверителност', terms:'Условия за ползване', cookies:'Бисквитки',
      addr:'<a href="mailto:privacy@callsliven.app">privacy@callsliven.app</a><br>Дипломен проект. Не е официален сайт на Община Сливен.', call112:'Спешно? Звънни на 112',
      myReports:'Моите сигнали', profile:'Профил', adminPanel:'Админ панел', superAdmin:'Super Admin', logout:'Изход', accountMenu:'Меню на профила',
      today:'днес', yesterday:'вчера', daysAgo:n => `преди ${n} дни`,
      cTitle:'Обновена политика за поверителност', cText:'Политиката за поверителност е променена. За да продължиш да ползваш профила си, прочети я и потвърди.',
      cVersion:'Версия', cCheck:'Прочетох новата <a href="privacy.html" target="_blank" rel="noopener">Политика за поверителност</a> и приемам <a href="terms.html" target="_blank" rel="noopener">Условията за ползване</a>.',
      cAccept:'Приемам', cTick:'Сложи отметката, за да потвърдиш.', cErr:'Не се записа. Провери връзката и опитай пак.'
    }
  };

  /* Category and subcategory names come from the database in Bulgarian (migration 003).
     In English they are shown from these lists. Only our own catalog is translated: what citizens write
     (title, description) and the addresses stay in Bulgarian, as on Call Sofia.
     A name that isn't here (added later by a migration) is shown as it is in the database. */
  const CAT_EN = {
    'Пътища':'Roads', 'Комунални услуги':'Utilities', 'Околна среда':'Environment', 'Животни':'Animals',
    'Строителство':'Construction', 'Транспорт и ред':'Transport and order', 'Безопасност':'Safety',
    'Здраве и хигиена':'Health and hygiene', 'Друго':'Other'
  };
  const SUB_EN = {
    'Опасна дупка на улица':'Dangerous pothole in the street',
    'Повреден тротоар':'Damaged pavement',
    'Пътна маркировка, знаци, пешеходни пътеки':'Road markings, signs, pedestrian crossings',
    'Неработещ светофар':'Traffic light not working',
    'Републикански път / АМ „Тракия“':'National road / Trakia motorway',
    'Нарушена настилка след разкопаване':'Damaged surface after digging works',
    'Неработещо улично осветление':'Street lighting not working',
    'Паднал стълб или кабел под напрежение':'Fallen pole or live cable',
    'Спряно електрозахранване':'Power cut',
    'Авария на водопровод, липса на вода':'Burst water main, no water',
    'Запушена канализация, шахта без капак':'Blocked sewer, manhole without a cover',
    'Миризма на газ, изтичане':'Gas smell or leak',
    'Проблем с топлоснабдяването':'District heating problem',
    'Нередовно сметоизвозване':'Irregular waste collection',
    'Нерегламентирано сметище':'Illegal dump',
    'Екологично замърсяване':'Environmental pollution',
    'Опасно дърво или клон':'Dangerous tree or branch',
    'Повредена детска площадка или пейка':'Damaged playground or bench',
    'Неподдържана зелена площ':'Neglected green area',
    'Безстопанствени животни':'Stray animals',
    'Нехуманно отношение към животни':'Animal cruelty',
    'Незаконно строителство или гараж':'Illegal construction or garage',
    'Опасна или самосрутваща се сграда':'Dangerous or collapsing building',
    'Неправилно паркиране, синя зона':'Illegal parking, blue zone',
    'Спирка или градски транспорт':'Bus stop or public transport',
    'Нарушаване на обществения ред':'Disturbing public order',
    'Пожар или опасност от пожар':'Fire or fire hazard',
    'Авария или бедствие':'Accident or disaster',
    'Дезинсекция, дератизация':'Pest control (insects, rodents)',
    'Хигиена, заразни болести, тютюнопушене':'Hygiene, infectious diseases, smoking',
    'Безопасност на храните':'Food safety',
    'Друго':'Other'
  };

  let lang = 'bg';     // Bulgarian unless the visitor chose English (same as auth.html)
  try { lang = localStorage.getItem('language') === 'en' ? 'en' : 'bg'; } catch (e) {}

  /* The staff panels (admin.html, super-admin.html: <body class="page-admin">) are only in Bulgarian.
     There the language switch is removed and the visitor's saved choice is left untouched,
     so the public pages still open in English for someone who chose it. */
  const isBgOnly = () => !!document.body && document.body.classList.contains('page-admin');
  let bgOnly = isBgOnly();
  if (bgOnly) lang = 'bg';

  const STATUS_KEYS = ['stNew', 'stSent', 'stProgress', 'stResolved'];
  const STATUS_CLASS = ['st-new', 'st-sent', 'st-progress', 'st-resolved'];

  const CS = {
    $, $$, reduce, STATUS_KEYS, STATUS_CLASS,
    get lang() { return lang; },
    t(key) { const v = strings[lang][key]; return v === undefined ? strings.en[key] : v; },
    /* pick the right language from a {bg, en} object */
    l(obj) { return obj ? (obj[lang] || obj.en || obj.bg || '') : ''; },
    addStrings(dict) { for (const k of ['en', 'bg']) Object.assign(strings[k], dict[k] || {}); },
    /* category / subcategory name from the database, in the chosen language */
    catName(name) { return (lang === 'en' && CAT_EN[name]) || name || ''; },
    subName(name) { return (lang === 'en' && SUB_EN[name]) || name || ''; },
    esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); },
    ago(days) { return days <= 0 ? CS.t('today') : days === 1 ? CS.t('yesterday') : CS.t('daysAgo')(days); },
    date(d) { return d.toLocaleDateString(lang === 'bg' ? 'bg-BG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); },
    dateShort(d) { return d.toLocaleDateString(lang === 'bg' ? 'bg-BG' : 'en-GB', { day: 'numeric', month: 'short' }); },
    /* ═════════ Motion (same timings as the motion section of base.css) ═════════
       enter(el, kind)  shows an element (removes hidden) and plays a short entrance
       leave(el, kind)  plays a short exit, then hides it; returns a promise
       stagger(parent)  plays the entrance on the children one after another
       kinds: fade, up, down, left, right, scale, blur. With prefers-reduced-motion nothing moves. */
    motion: (() => {
      const T = { micro:150, ctrl:200, menu:220, panel:280, modal:300, page:380 };
      const OUT = 'cubic-bezier(.22,.8,.24,1)', IN = 'cubic-bezier(.4,0,1,1)';
      const FROM = { fade:{}, up:{ transform:'translateY(10px)' }, down:{ transform:'translateY(-6px)' }, left:{ transform:'translateX(-14px)' },
        right:{ transform:'translateX(14px)' }, scale:{ transform:'scale(.97)' }, blur:{ filter:'blur(6px)' } };
      const TO = { fade:{}, up:{ transform:'translateY(6px)' }, down:{ transform:'translateY(6px)' }, left:{ transform:'translateX(-12px)' },
        right:{ transform:'translateX(12px)' }, scale:{ transform:'scale(.98)' }, blur:{ filter:'blur(4px)' } };
      // with prefers-reduced-motion only the fade stays: no slide, scale or blur
      const still = el => !el.animate;
      return {
        T,
        enter(el, kind = 'up', ms = T.panel) {
          if (!el) return;
          el.hidden = false;
          if (still(el)) return;
          const f = reduce ? {} : (FROM[kind] || FROM.fade);
          el.animate([{ opacity:0, ...f }, { opacity:1, transform:'none', filter:'none' }], { duration:ms, easing:OUT });
        },
        leave(el, kind = 'fade', ms = T.micro + 30) {
          return new Promise(done => {
            if (!el || el.hidden) return done();
            if (still(el)) { el.hidden = true; return done(); }
            const t = reduce ? {} : (TO[kind] || TO.fade);
            const a = el.animate([{ opacity:1 }, { opacity:0, ...t }], { duration:ms, easing:IN });
            a.onfinish = a.oncancel = () => { el.hidden = true; done(); };
          });
        },
        stagger(parent) {
          if (!parent) return;
          [...parent.children].forEach((c, i) => c.style.setProperty('--i', i));
          parent.classList.remove('m-stagger'); void parent.offsetWidth; parent.classList.add('m-stagger');
        }
      };
    })(),

    statusPill(i) {
      return `<span class="status ${STATUS_CLASS[i]}"><span class="s-dot"></span><span class="s-text">${CS.t(STATUS_KEYS[i])}</span></span>`;
    },

    setLang(next) {
      lang = !bgOnly && next === 'en' ? 'en' : 'bg';
      if (!bgOnly) { try { localStorage.setItem('language', lang); } catch (e) {} }
      document.documentElement.lang = lang;
      $$('[data-i18n]').forEach(el => { const v = CS.t(el.dataset.i18n); if (typeof v === 'string') el.innerHTML = v; });
      $$('[data-i18n-ph]').forEach(el => { el.placeholder = CS.t(el.dataset.i18nPh); });
      $$('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', CS.t(el.dataset.i18nAria)); });
      $$('.lang button').forEach(b => { const on = b.dataset.lang === lang; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
      document.dispatchEvent(new CustomEvent('cs:lang', { detail: lang }));
    },

    /* Base map tiles: MapTiler (if a key is set in js/config.js) → CARTO light.
       If MapTiler keeps failing, CARTO is tried automatically.
       The OpenStreetMap tile server is not used: it blocks sites like ours ("Access blocked", 403)
       and its usage policy does not allow it as a free tile service. The map data is still © OpenStreetMap. */
    tiles(map) {
      // Leaflet gives its layers z-index 400–1000. Keep them inside the map, or they cover the navigation
      // (z-index 60) — on phones the open menu showed the map on top of it. Every map on the site comes through here.
      map.getContainer().style.isolation = 'isolate';
      const cfg = window.CS_CONFIG || {};
      const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
      const providers = [];
      if (cfg.MAPTILER_KEY) providers.push({
        url: `https://api.maptiler.com/maps/${cfg.MAPTILER_STYLE || 'streets-v2'}/256/{z}/{x}/{y}.png?key=${cfg.MAPTILER_KEY}`,
        opt: { maxZoom: 20, attribution: '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> ' + OSM }
      });
      providers.push({ url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
        opt: { maxZoom: 19, subdomains: 'abcd', attribution: OSM + ' &copy; <a href="https://carto.com/attributions">CARTO</a>' } });

      let i = 0, layer = null, errors = 0, loaded = 0;
      const use = n => {
        if (layer) map.removeLayer(layer);
        errors = 0; loaded = 0;
        layer = L.tileLayer(providers[n].url, providers[n].opt).addTo(map);
        layer.on('tileload', () => { loaded++; });
        layer.on('tileerror', () => {
          errors++;
          if (errors >= 4 && loaded === 0 && i < providers.length - 1) { i++; use(i); }
        });
      };
      use(0);
    },

    /* Custom dropdown that looks the same in every browser (native <select> lists can't be styled).
       root: an empty element
       opts: { icon, label(), value, onChange(value), isActive(value),
               multi: true → value is an array; the option with value '' means "all" and clears the choice;
               many(n) → button text when several are chosen }
       options: [{ value, label, meta, icon }] — icon is optional HTML shown before the label */
    dropdown(root, opts) {
      const id = 'dd' + Math.random().toString(36).slice(2, 7);
      const chevron = '<svg class="dd-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      const check = '<svg class="dd-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>';
      root.classList.add('dd');
      root.innerHTML = `<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}">
          ${opts.icon || ''}<span class="dd-value"></span>${chevron}</button>
        <ul class="dd-menu" id="${id}" role="listbox" tabindex="-1"${opts.multi ? ' aria-multiselectable="true"' : ''}></ul>`;
      if (opts.multi) root.classList.add('multi');
      const btn = $('.dd-btn', root), menu = $('.dd-menu', root), valueEl = $('.dd-value', root);
      let options = [], value = opts.value, active = 0;

      const isSel = o => opts.multi ? (o.value === '' ? value.length === 0 : value.includes(o.value)) : o.value === value;
      const text = () => {
        if (!opts.multi) { const cur = options.find(o => o.value === value) || options[0]; return cur ? cur.label : ''; }
        if (!value.length) return options[0] ? options[0].label : '';
        if (value.length === 1) { const o = options.find(x => x.value === value[0]); return o ? o.label : ''; }
        return opts.many ? opts.many(value.length) : value.length + '';
      };
      const render = () => {
        const t = text();
        valueEl.textContent = t;
        btn.setAttribute('aria-label', (opts.label ? opts.label() + ': ' : '') + t);
        root.classList.toggle('on', !!opts.isActive && opts.isActive(value));
        menu.innerHTML = options.map((o, i) => `<li role="option" id="${id}-${i}" data-i="${i}" aria-selected="${isSel(o)}"${o.value === '' ? ' class="dd-all"' : ''}>
          ${check}${o.icon || ''}<span class="dd-label">${CS.esc(o.label)}</span>${o.meta !== undefined ? `<span class="dd-meta">${o.meta}</span>` : ''}</li>`).join('');
      };
      const setActive = i => {
        active = (i + options.length) % options.length;
        $$('li', menu).forEach((li, j) => li.classList.toggle('active', j === active));
        menu.setAttribute('aria-activedescendant', `${id}-${active}`);
        const li = $$('li', menu)[active]; li && li.scrollIntoView({ block: 'nearest' });
      };
      const open = () => {
        if (root.classList.contains('open')) return;
        document.querySelectorAll('.dd.open').forEach(d => d !== root && d.dispatchEvent(new Event('dd:close')));
        root.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
        setActive(Math.max(0, options.findIndex(isSel)));
        void menu.offsetWidth;                 // let the menu become visible before focusing it
        menu.focus({ preventScroll: true });
        if (document.activeElement !== menu) requestAnimationFrame(() => menu.focus({ preventScroll: true }));
      };
      const close = (focusBtn = true) => {
        if (!root.classList.contains('open')) return;
        root.classList.remove('open'); btn.setAttribute('aria-expanded', 'false');
        if (focusBtn) btn.focus({ preventScroll: true });
      };
      const choose = i => {
        const o = options[i]; if (!o) return;
        if (opts.multi) {
          // several can be ticked; the list stays open
          value = o.value === '' ? [] : value.includes(o.value) ? value.filter(v => v !== o.value) : [...value, o.value];
          render(); setActive(i);
          opts.onChange && opts.onChange([...value]);
          return;
        }
        value = o.value; render(); close();
        opts.onChange && opts.onChange(value);
      };
      root.addEventListener('dd:close', () => close(false));
      btn.addEventListener('click', () => root.classList.contains('open') ? close() : open());
      btn.addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); } });
      menu.addEventListener('click', e => { const li = e.target.closest('li'); if (li) choose(+li.dataset.i); });
      menu.addEventListener('mousemove', e => { const li = e.target.closest('li'); if (li && +li.dataset.i !== active) setActive(+li.dataset.i); });
      menu.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
        else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
        else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
        else if (e.key === 'Escape' || e.key === 'Tab') { close(e.key === 'Escape'); }
        else if (e.key.length === 1) { // jump to the first option starting with the typed letter
          const k = e.key.toLocaleLowerCase();
          const i = options.findIndex((o, j) => j > active && o.label.toLocaleLowerCase().startsWith(k));
          const f = i >= 0 ? i : options.findIndex(o => o.label.toLocaleLowerCase().startsWith(k));
          if (f >= 0) setActive(f);
        }
      });
      // composedPath() still knows the clicked row even if the list was re-drawn during the click
      document.addEventListener('click', e => { if (!e.composedPath().includes(root)) close(false); });

      return {
        update(newOptions, newValue) {
          options = newOptions; if (newValue !== undefined) value = newValue;
          render();
          if (root.classList.contains('open')) setActive(active);   // keep the highlighted row after a refresh
        },
        get value() { return value; }
      };
    },

    initNav() {
      const navbar = $('#navbar');
      if (!navbar) return;
      // pages without a photo hero keep the white bar from the start
      const solid = navbar.classList.contains('solid');
      const onScroll = () => navbar.classList.toggle('scrolled', solid || scrollY > 60);
      addEventListener('scroll', onScroll, { passive: true });
      onScroll();

      const links = $('#nav-links'), toggle = $('#menu-toggle');
      const setMenu = open => {
        links.classList.toggle('show', open);
        toggle.classList.toggle('active', open);
        toggle.setAttribute('aria-expanded', open);
        document.body.classList.toggle('menu-open', open);
      };
      toggle.addEventListener('click', () => setMenu(!links.classList.contains('show')));
      $$('a', links).forEach(a => a.addEventListener('click', () => setMenu(false)));
      addEventListener('resize', () => { if (innerWidth > 860) setMenu(false); });
      addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

      // mark the current page in the navigation
      const here = location.pathname.split('/').pop() || 'index.html';
      $$('a', links).forEach(a => {
        const target = a.getAttribute('href').split('?')[0];
        if (target === here || (here === 'report.html' && target === 'reports.html')) a.classList.add('active');
      });
    },

    initReveal(root = document) {
      const targets = $$('.reveal, .reveal-left, .reveal-right, .stagger', root).filter(el => !el.classList.contains('visible'));
      if (!('IntersectionObserver' in window)) { targets.forEach(el => el.classList.add('visible')); return; }
      const io = new IntersectionObserver(entries => {
        entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
      }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
      targets.forEach(el => io.observe(el));
    },

    /* ═════════ Logged-in state ═════════
       supabase-js is loaded only when it is needed (a saved session, or a page that needs a user),
       so visitors who never logged in don't download it. */
    loadScript(src) {
      return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('load ' + src));
        document.head.appendChild(s);
      });
    },
    async client() {
      if (window.SB) return window.SB;
      if (!window.CS_CONFIG || !window.CS_CONFIG.SUPABASE_URL) await CS.loadScript('js/config.js');
      if (!window.supabase) await CS.loadScript('vendor/supabase-js-2.118.0/supabase.js');
      if (!window.SB) await CS.loadScript('js/sb.js');
      return window.SB;
    },
    // the session supabase-js saved in this browser (read without loading the library)
    savedSession() {
      try {
        const key = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k));
        const v = key && JSON.parse(localStorage.getItem(key));
        return v && v.user ? v : null;
      } catch (e) { return null; }
    },
    user: null,       // { id, email, firstName, lastName, role } once known
    /* { sb, user, profile } for the logged-in user, or null. Pages that need a user call CS.requireUser(). */
    async session() {
      if (!CS.savedSession()) return null;
      try {
        const sb = await CS.client();
        const { data: { user } } = await sb.auth.getUser();      // asks the server: an old or revoked token gives null
        if (!user) return null;
        const { data: profile } = await sb.from('profiles')
          .select('first_name, last_name, phone, role, active, restricted_until, consent_version, consent_at, created_at')
          .eq('id', user.id).maybeSingle();
        if (profile && profile.active === false) { await sb.auth.signOut(); return null; }
        return { sb, user, profile };
      } catch (e) { return null; }
    },
    async requireUser() {
      const ctx = await CS.session();
      if (!ctx) {
        // some local servers drop ".html" from the address (/submit) — put it back so auth.html accepts it
        let here = location.pathname.split('/').pop() || 'index.html';
        if (!here.endsWith('.html')) here += '.html';
        location.href = 'auth.html?next=' + encodeURIComponent(here + location.search) + '#login';
        return null;
      }
      return ctx;
    },
    async logout() {
      try { const sb = await CS.client(); await sb.auth.signOut(); } catch (e) {}
      location.href = 'auth.html';
    },
    /* replace the "Log in" link with the user menu, or put it back.
       Anything on the page with class "super-only" (and the menu link) shows only for a Super Admin.
       This only hides links: the database still checks the role and MFA on every request. */
    renderUser(u) {
      CS.user = u;
      CS.renderRailUser(u);
      $$('.super-only').forEach(x => { x.hidden = !u || u.role !== 'super_admin'; });
      const right = $('.nav-right');
      if (!right) return;
      let menu = $('#user-menu', right), login = $('.login', right);
      if (!u) {
        if (menu) menu.remove();
        if (login) login.hidden = false;
        return;
      }
      if (login) login.hidden = true;
      if (!menu) {
        menu = document.createElement('div');
        menu.className = 'user-menu'; menu.id = 'user-menu';
        menu.innerHTML = `
          <button type="button" class="user-btn" aria-haspopup="true" aria-expanded="false" aria-controls="user-pop" data-i18n-aria="accountMenu">
            <span class="avatar" aria-hidden="true"></span><span class="user-name"></span>
            <svg class="user-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          <div class="user-pop" id="user-pop">
            <div class="user-head"><b class="user-full"></b><span class="user-mail"></span></div>
            <a href="submit.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg><span data-i18n="ctaSubmit">${CS.t('ctaSubmit')}</span></a>
            <a href="my-reports.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6M8 2h8v4H8z"/><rect x="4" y="4" width="16" height="18" rx="2.5"/><path d="M8 11h8M8 15h5"/></svg><span data-i18n="myReports">${CS.t('myReports')}</span></a>
            <a href="profile.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><span data-i18n="profile">${CS.t('profile')}</span></a>
            <a href="admin.html" class="staff-only" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6L12 3z"/></svg><span data-i18n="adminPanel">${CS.t('adminPanel')}</span></a>
            <a href="super-admin.html" class="super-only" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.7-8.7M16 7l3 3M18 5l2 2"/></svg><span data-i18n="superAdmin">${CS.t('superAdmin')}</span></a>
            <button type="button" class="user-logout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/></svg><span data-i18n="logout">${CS.t('logout')}</span></button>
          </div>`;
        right.insertBefore(menu, login || $('.menu-toggle', right));
        const btn = $('.user-btn', menu);
        const setOpen = open => { menu.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
        btn.addEventListener('click', () => setOpen(!menu.classList.contains('open')));
        document.addEventListener('click', e => { if (!menu.contains(e.target)) setOpen(false); });
        menu.addEventListener('keydown', e => { if (e.key === 'Escape') { setOpen(false); btn.focus(); } });
        $('.user-logout', menu).addEventListener('click', CS.logout);
        btn.setAttribute('aria-label', CS.t('accountMenu'));
      }
      // names go in as text, never as HTML (SEC-5)
      const initials = ((u.firstName || '').trim()[0] || '') + ((u.lastName || '').trim()[0] || '');
      $('.avatar', menu).textContent = (initials || (u.email || '?')[0]).toUpperCase();
      $('.user-name', menu).textContent = u.firstName || '';
      $('.user-full', menu).textContent = [u.firstName, u.lastName].filter(Boolean).join(' ');
      $('.user-mail', menu).textContent = u.email || '';
      $('.staff-only', menu).hidden = !(u.role === 'admin' || u.role === 'super_admin');
      $('.super-only', menu).hidden = u.role !== 'super_admin';
      const here = location.pathname.split('/').pop() || 'index.html';
      $$('.user-pop a', menu).forEach(x => x.classList.toggle('active', x.getAttribute('href') === here));
    },
    async initAuth() {
      const saved = CS.savedSession();
      if (!saved) return CS.renderUser(null);
      // 1) show the name at once from what the browser saved (no flicker of "Log in")
      const m = saved.user.user_metadata || {};
      CS.renderUser({ id:saved.user.id, email:saved.user.email, firstName:m.first_name, lastName:m.last_name, role:null });
      // 2) then check with the server and take the names and role from the profile
      const ctx = await CS.session();
      if (!ctx) return CS.renderUser(null);
      const p = ctx.profile || {};
      CS.renderUser({ id:ctx.user.id, email:ctx.user.email, firstName:p.first_name, lastName:p.last_name, role:p.role });
      ctx.sb.auth.onAuthStateChange(evt => { if (evt === 'SIGNED_OUT') CS.renderUser(null); });
      document.dispatchEvent(new CustomEvent('cs:user', { detail: CS.user }));
      CS.checkConsent(ctx);
    },

    /* ═════════ New privacy policy version (AUTH-2, privacy.html §10) ═════════
       When POLICY_VERSION in js/config.js differs from the version saved in the profile, a window asks the person
       to read the new policy and accept it, or log out. Nothing else on the page can be used until then.
       The answer is saved by the database function accept_policy (migration 025) with the server time and an
       Audit Log entry; the browser cannot write consent_version itself. */
    async checkConsent(ctx) {
      const want = (window.CS_CONFIG || {}).POLICY_VERSION;
      const p = ctx && ctx.profile;
      if (!want || !p || p.consent_version === want || $('#consent')) return;
      if (!$('link[data-consent]')) {
        const l = document.createElement('link');
        l.rel = 'stylesheet'; l.href = 'css/consent.css'; l.dataset.consent = '1';
        document.head.appendChild(l);
      }
      const back = document.createElement('div');
      back.className = 'consent-back'; back.id = 'consent';
      back.innerHTML = `
        <div class="consent-box" role="dialog" aria-modal="true" aria-labelledby="consent-t" aria-describedby="consent-x">
          <span class="consent-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m9 12 2 2 4-4"/></svg></span>
          <h2 id="consent-t" data-i18n="cTitle">${CS.t('cTitle')}</h2>
          <p id="consent-x" data-i18n="cText">${CS.t('cText')}</p>
          <p class="consent-ver"><span data-i18n="cVersion">${CS.t('cVersion')}</span>: <b></b></p>
          <label class="consent-check"><input type="checkbox" id="consent-ok"><span data-i18n="cCheck">${CS.t('cCheck')}</span></label>
          <p class="consent-err" role="alert"></p>
          <div class="consent-nav">
            <button type="button" class="btn consent-out" data-i18n="logout">${CS.t('logout')}</button>
            <button type="button" class="btn btn-accent consent-yes"><span class="spin" aria-hidden="true"></span><span data-i18n="cAccept">${CS.t('cAccept')}</span></button>
          </div>
        </div>`;
      $('.consent-ver b', back).textContent = want;
      // everything behind the window is out of reach for the mouse, the keyboard and screen readers
      const behind = $$('body > *').filter(e => e !== back && e.tagName !== 'SCRIPT');
      behind.forEach(e => { e.inert = true; });
      document.body.appendChild(back);
      document.body.classList.add('consent-open');
      const box = $('#consent-ok', back), err = $('.consent-err', back), yes = $('.consent-yes', back);
      const showErr = key => { err.textContent = CS.t(key); err.classList.add('show'); };
      back.addEventListener('keydown', e => {
        if (e.key === 'Escape') e.preventDefault();          // the window cannot be skipped
        if (e.key !== 'Tab') return;
        const f = $$('a, input, button', back).filter(x => !x.disabled);
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
      box.addEventListener('change', () => err.classList.remove('show'));
      $('.consent-out', back).addEventListener('click', CS.logout);
      yes.addEventListener('click', async () => {
        if (!box.checked) { showErr('cTick'); box.focus(); return; }
        yes.classList.add('loading'); yes.disabled = true;
        const { error } = await ctx.sb.rpc('accept_policy', { p_version: want });
        yes.classList.remove('loading'); yes.disabled = false;
        if (error) { console.warn('[CallSliven] accept_policy:', error); showErr('cErr'); return; }
        p.consent_version = want;
        behind.forEach(e => { e.inert = false; });
        document.body.classList.remove('consent-open');
        await CS.motion.leave(back, 'fade', CS.motion.T.modal - 60);   // the window fades out instead of vanishing
        back.remove();
        document.dispatchEvent(new CustomEvent('cs:consent', { detail: want }));
      });
      setTimeout(() => box.focus(), 50);
    },

    /* optional photos (assets/…): drop the <img> if the file is missing, so the drawn placeholder shows.
       Replaces inline onerror="this.remove()", which the CSP will block (SEC-3). */
    dropMissingImages(root = document) {
      $$('img', root).forEach(img => {
        if (img.complete && img.getAttribute('src') && !img.naturalWidth) img.remove();
        else img.addEventListener('error', () => img.remove(), { once: true });
      });
    },

    /* ═════════ Left glass rail (desktop) + floating glass menu (phones), on every page ═════════
       The home page has its own copy in index.html (with the map panel); everywhere else it is built here,
       so the pages keep their HTML. The old top bar stays in the HTML (for the user menu code) but is hidden.
       The staff panels (page-admin) get the rail too, without the language switch (they are Bulgarian only).
       "Admin panel" shows for staff and "Super Admin" only for a Super Admin (renderRailUser / renderUser). */
    initRail() {
      if ($('#rail')) return;
      const sv = (d, w = '1.8') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
      const I = {
        map:'<path d="m9 4-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
        // "Reports": a list (it was a clock)
        list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.6"/>',
        mail:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
        help:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="m5.6 5.6 3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>',
        mine:'<path d="M9 4h6M8 2h8v4H8z"/><rect x="4" y="4" width="16" height="18" rx="2.5"/><path d="M8 11h8M8 15h5"/>',
        shield:'<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6L12 3z"/>',
        key:'<circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.7-8.7M16 7l3 3M18 5l2 2"/>',
        user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
        plus:'<path d="M12 5v14M5 12h14"/>', menu:'<path d="M4 7h16M4 12h16M4 17h10"/>', close:'<path d="M6 6l12 12M18 6 6 18"/>'
      };
      const here = (location.pathname.split('/').pop() || 'index.html').replace(/(\.html)?$/, '.html');
      const items = [
        ['index.html', 'navMap', 'map'], ['reports.html', 'navReports', 'list', ['report.html']], ['letters.html', 'navLetters', 'mail'],
        ['help.html', 'navHelp', 'help'], ['my-reports.html', 'myReports', 'mine', [], 'u-only'], ['admin.html', 'adminPanel', 'shield', [], 'staff-only'],
        ['super-admin.html', 'superAdmin', 'key', [], 'super-only']
      ];
      const on = (href, also = []) => href === here || also.includes(here);
      const li = (sheet) => ([href, key, ic, also, cls]) =>
        `<li${cls ? ` class="${cls}" hidden` : ''}><a href="${href}"${on(href, also) ? ' class="on" aria-current="page"' : ''}>${sv(I[ic])}<span${sheet ? '' : ' class="tip"'} data-i18n="${key}">${CS.t(key)}</span></a></li>`;
      // no language switch on the Bulgarian-only staff panels
      const lang = cls => bgOnly ? '' : `<div class="lang ${cls}" role="group" aria-label="Language"><button data-lang="bg" aria-pressed="true">BG</button><button data-lang="en" aria-pressed="false">EN</button></div>`;
      const rail = document.createElement('nav');
      rail.className = 'rail'; rail.id = 'rail'; rail.setAttribute('aria-label', CS.t('mainNav')); rail.dataset.i18nAria = 'mainNav';
      rail.innerHTML = `<a class="rail-logo" href="index.html"><img src="assets/gerb.png" alt=""><span class="tip">CallSliven</span></a>
        <ul class="rail-nav">${items.map(li(false)).join('')}</ul>
        <div class="rail-foot">${lang('rail-lang')}
          <a class="rail-add" href="submit.html">${sv(I.plus, '2.2')}<span class="tip" data-i18n="ctaSubmit">${CS.t('ctaSubmit')}</span></a>
          <a class="rail-user${here === 'profile.html' ? ' on' : ''}" id="rail-user" href="auth.html#login"><span class="rail-av" id="rail-av">${sv(I.user)}</span><span class="tip" id="rail-user-tip" data-i18n="login">${CS.t('login')}</span></a>
        </div>`;
      const fab = document.createElement('button');
      fab.type = 'button'; fab.className = 'm-fab'; fab.id = 'm-fab'; fab.setAttribute('aria-haspopup', 'dialog'); fab.setAttribute('aria-controls', 'msheet');
      fab.setAttribute('aria-label', CS.t('menu')); fab.dataset.i18nAria = 'menu';
      fab.innerHTML = `<img src="assets/gerb.png" alt="">${sv(I.menu, '2')}`;
      const sheet = document.createElement('div');
      sheet.className = 'msheet'; sheet.id = 'msheet'; sheet.hidden = true;
      sheet.innerHTML = `<div class="ms-veil" data-ms-close></div>
        <div class="ms-panel" role="dialog" aria-modal="true" aria-labelledby="ms-title">
          <div class="ms-head"><a class="ms-brand" href="index.html"><img src="assets/gerb.png" alt=""><b id="ms-title">Call<em>Sliven</em></b></a>
            <button type="button" class="ms-x" data-ms-close aria-label="${CS.t('close')}" data-i18n-aria="close">${sv(I.close, '2')}</button></div>
          <p class="ms-h" data-i18n="navHead">${CS.t('navHead')}</p>
          <ul class="ms-nav">${items.slice(0, 4).map(li(true)).join('')}</ul>
          <p class="ms-h" data-i18n="personal">${CS.t('personal')}</p>
          <ul class="ms-nav">${items.slice(4).map(li(true)).join('')}
            <li><a href="auth.html#login" id="ms-user">${sv(I.user)}<span data-i18n="login">${CS.t('login')}</span></a></li></ul>
          ${lang('ms-lang')}
          <a class="ms-cta" href="submit.html">${sv(I.plus, '2.2')}<span data-i18n="ctaSubmit">${CS.t('ctaSubmit')}</span></a>
        </div>`;
      const skip = $('.skip');
      document.body.insertBefore(rail, skip ? skip.nextSibling : document.body.firstChild);
      rail.after(fab, sheet);
      document.body.classList.add('has-rail');

      // phone menu: open, close (Esc, ✕, the veil), keep Tab inside
      let from = null, tok = 0;
      const open = () => { tok++; sheet.classList.remove('closing'); from = document.activeElement; sheet.hidden = false; document.body.classList.add('ms-open'); requestAnimationFrame(() => $('.ms-x', sheet).focus()); };
      const close = () => {
        if (sheet.hidden || sheet.classList.contains('closing')) return;
        document.body.classList.remove('ms-open'); if (from) from.focus();
        const t = ++tok; sheet.classList.add('closing');
        setTimeout(() => { if (t !== tok) return; sheet.classList.remove('closing'); sheet.hidden = true; }, 200);
      };
      fab.addEventListener('click', open);
      $$('[data-ms-close]', sheet).forEach(b => b.addEventListener('click', close));
      sheet.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
        if (e.key !== 'Tab') return;
        const f = $$('a[href], button', $('.ms-panel', sheet)).filter(x => x.offsetParent !== null);
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
      addEventListener('resize', () => { if (innerWidth > 860) close(); });

      // the rail stays put and slides up just enough to stop above the footer
      const foot = $('.footer');
      let tick = false;
      const fit = () => { tick = false; if (!foot) return; const lift = Math.max(0, innerHeight - foot.getBoundingClientRect().top); rail.style.transform = lift ? `translateY(${-lift}px)` : ''; };
      const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(fit); } };
      addEventListener('scroll', onScroll, { passive:true }); addEventListener('resize', onScroll); fit();
    },
    /* the person in the rail and the phone menu (initials, own links). Only shows links: the database checks every right. */
    renderRailUser(u) {
      const ru = $('#rail-user'), av = $('#rail-av'), tip = $('#rail-user-tip'), mu = $('#ms-user');
      if (!ru || !av || !tip || !mu || !document.body.classList.contains('has-rail')) return;
      const staff = !!u && (u.role === 'admin' || u.role === 'super_admin');
      $$('.rail .u-only, .msheet .u-only').forEach(x => { x.hidden = !u; });
      $$('.rail .staff-only, .msheet .staff-only').forEach(x => { x.hidden = !staff; });
      const ms = $('span', mu);
      if (!u) {
        ru.href = 'auth.html#login'; ru.classList.remove('in'); av.innerHTML = CS._userIco || av.innerHTML;
        tip.setAttribute('data-i18n', 'login'); tip.textContent = CS.t('login');
        mu.href = 'auth.html#login'; ms.setAttribute('data-i18n', 'login'); ms.textContent = CS.t('login');
        return;
      }
      if (!CS._userIco) CS._userIco = av.innerHTML;
      const initials = ((u.firstName || '').trim()[0] || '') + ((u.lastName || '').trim()[0] || '');
      ru.href = 'profile.html'; ru.classList.add('in');
      av.textContent = (initials || (u.email || '?')[0]).toUpperCase();          // text only (SEC-5)
      tip.removeAttribute('data-i18n'); tip.textContent = [u.firstName, u.lastName].filter(Boolean).join(' ') || CS.t('profile');
      mu.href = 'profile.html'; ms.setAttribute('data-i18n', 'profile'); ms.textContent = CS.t('profile');
    },

    start() {
      bgOnly = isBgOnly();
      if (bgOnly) { lang = 'bg'; $$('.lang').forEach(x => x.remove()); }
      CS.dropMissingImages();
      // one listener for every language button, including the ones initRail() builds just below
      // (binding each button here missed the rail and the phone menu on every page except the home page)
      if (!CS._langBound) {
        CS._langBound = true;
        document.addEventListener('click', e => {
          const b = e.target.closest && e.target.closest('.lang button[data-lang]');
          if (b) CS.setLang(b.dataset.lang);
        });
      }
      CS.initRail();
      CS.initNav();
      CS.setLang(lang);
      CS.initReveal();
      CS.initAuth();
    }
  };

  window.CS = CS;
})();
