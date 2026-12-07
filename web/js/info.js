/* CallSliven — shared by the information pages (help.html, letters.html):
   the blurred map behind the cards, the section bar that follows the reader, and the questions that open one at a time.
   Loads after common.js and before the page's own script. */
(() => {
  const { $, $$ } = CS;

  /* blurred map behind the cards (not interactive) */
  function initBgMap() {
    if (!window.L || !$('#bgmap')) return;
    const m = L.map('bgmap', { zoomControl:false, attributionControl:false, dragging:false, scrollWheelZoom:false, doubleClickZoom:false,
      boxZoom:false, keyboard:false, touchZoom:false, tap:false, inertia:false }).setView([42.6824, 26.3229], 15);
    CS.tiles(m);
  }

  /* the section bar: marks the section being read, scrolls to a section on click */
  function initTabs() {
    const links = $$('.ix-tabs-in a');
    const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
    if (!secs.length) return;
    let cur = -1;
    function mark() {
      const line = innerWidth <= 860 ? 90 : 130;
      let k = 0;
      secs.forEach((s, i) => { if (s.getBoundingClientRect().top < line) k = i; });
      // at the very bottom the last section counts, even if it is short
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) k = secs.length - 1;
      if (k === cur) return;
      cur = k;
      links.forEach((a, i) => { a.classList.toggle('on', i === k); if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      // phone: keep the active chip in view inside the bar
      const bar = $('.ix-tabs-in'), on = links[k];
      if (bar && on && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: on.offsetLeft - 8, behavior: CS.reduce ? 'auto' : 'smooth' });
    }
    let raf = 0;
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; mark(); }); }, { passive:true });
    addEventListener('resize', mark);
    links.forEach(a => a.addEventListener('click', e => {
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: CS.reduce ? 'auto' : 'smooth', block:'start' });
      history.replaceState(null, '', '#' + t.id);
    }));
    mark();
  }

  /* questions: one open at a time */
  function initFaq() {
    $$('.faq-item').forEach(item => {
      const q = $('.faq-question', item);
      q.addEventListener('click', () => {
        const open = !item.classList.contains('open');
        $$('.faq-item').forEach(o => { o.classList.remove('open'); $('.faq-question', o).setAttribute('aria-expanded', 'false'); });
        if (open) { item.classList.add('open'); q.setAttribute('aria-expanded', 'true'); }
      });
    });
  }

  window.INFO = { start() { initBgMap(); initTabs(); initFaq(); } };
})();
