/* CallSliven — legal pages (privacy, terms), in the glass style.
   The layout, the section bar and the blurred map come from js/info.js; the text of the documents is only in Bulgarian.
   1. Always open at the top, even when the link has #section (e.g. the footer's "Cookies" → privacy.html#storage)
      or the browser would restore an old scroll position. For a #section link the matching tab lights up instead.
   2. The "new policy version" window (common.js) is never shown here: it would cover the very text it asks you to read.
      It still appears on every other page until the new version is accepted.
   3. "Back to top" button. */
(() => {
  const { $ } = CS;

  /* 1. start at the top */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const hash = location.hash;
  if (hash) history.replaceState(null, '', location.pathname + location.search);   // the browser no longer jumps there
  const toTop = () => scrollTo({ top:0, left:0, behavior:'instant' });
  toTop();
  addEventListener('load', toTop);
  addEventListener('pageshow', e => { if (e.persisted) toTop(); });     // back from another page (from the cache)

  /* 2. no consent window on the documents themselves */
  CS.checkConsent = async () => {};

  CS.start();
  INFO.start();

  const link = hash && /^#[\w-]+$/.test(hash) && $('.ix-tabs-in a[href="' + hash + '"]');
  if (link) {
    const bar = $('.ix-tabs-in');
    if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = link.offsetLeft - 8;
    link.classList.add('flash');
    link.addEventListener('animationend', () => link.classList.remove('flash'), { once:true });
  }

  /* 3. back to top */
  const btn = $('.lg-top');
  if (btn) {
    addEventListener('scroll', () => btn.classList.toggle('show', scrollY > 600), { passive:true });
    btn.addEventListener('click', () => scrollTo({ top:0, behavior: CS.reduce ? 'auto' : 'smooth' }));
  }
})();
