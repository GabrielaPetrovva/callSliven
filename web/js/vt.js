/* CallSliven — page transitions without console noise.
   base.css turns on the browser's own page transitions (@view-transition{navigation:auto}).
   When the browser cannot run one (the page redirects at once, opens in a new tab, reloads, goes back while loading…),
   it skips the animation and rejects the transition's promises. Nobody waits on them, so Chrome printed
   "Uncaught (in promise) InvalidStateError: Transition was aborted…". Here we accept that quietly: the page simply loads without the animation.
   Must load in <head> (before the first paint), so it is a separate tiny file and not part of common.js. */
(() => {
  const quiet = vt => {
    if (!vt) return;
    ['ready', 'finished', 'updateCallbackDone'].forEach(k => { if (vt[k] && vt[k].catch) vt[k].catch(() => {}); });
  };
  addEventListener('pagereveal', e => quiet(e.viewTransition));   // the new page
  addEventListener('pageswap', e => quiet(e.viewTransition));     // the page we leave
})();
