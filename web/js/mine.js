/* CallSliven — shared by "My reports" and "Profile" (the citizen's own area), glass style.
   The blurred map behind the cards, the "My reports | Profile" switch, and on the profile page the card at the top
   with the initials and the name. Loads after common.js and before the page's own script (profile.js itself is unchanged). */
(() => {
  const { $ } = CS;

  CS.addStrings({
    bg: { swMine:'Моите сигнали', swProfile:'Профил', swAria:'Моят профил', mineEb:'Моят профил', whoSince:d => `Профил от ${d}`, pData:'Лични данни', metaT:'Профил' },
    en: { swMine:'My reports', swProfile:'Profile', swAria:'My profile', mineEb:'My profile', whoSince:d => `Profile since ${d}`, pData:'Personal details', metaT:'Profile' }
  });

  /* blurred map behind the cards (not interactive) */
  function initBgMap() {
    if (!window.L || !$('#bgmap')) return;
    const m = L.map('bgmap', { zoomControl:false, attributionControl:false, dragging:false, scrollWheelZoom:false, doubleClickZoom:false,
      boxZoom:false, keyboard:false, touchZoom:false, tap:false, inertia:false }).setView([42.6824, 26.3229], 15);
    CS.tiles(m);
  }

  /* profile page: initials and name at the top. The name follows every CS.renderUser call
     (log in, and after "Save changes" in profile.js), so the card is never out of date. */
  function initWho() {
    if (!$('#who-name')) return;
    const paint = u => {
      const name = u ? [u.firstName, u.lastName].filter(Boolean).join(' ') : '';
      $('#who-name').textContent = name;
      $('#av').textContent = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    };
    const orig = CS.renderUser.bind(CS);
    CS.renderUser = u => { orig(u); paint(u); };
    // "Profile since …" comes from the facts card that profile.js fills in
    const since = $('#m-since');
    if (since) new MutationObserver(() => {
      const t = since.textContent.trim();
      $('#who-sub').textContent = t && t !== CS.t('none') ? CS.t('whoSince')(t) : '';
    }).observe(since, { childList:true, characterData:true, subtree:true });
  }

  initWho();
  initBgMap();
})();
