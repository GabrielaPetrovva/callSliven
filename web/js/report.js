/* CallSliven — report.html is only a forward now: a single report opens on the map.
   report.html?number=2026431 → index.html?n=2026431 (replace: "Back" does not return to this empty page).
   A duplicate or a non-public number is handled by the map page itself (get_public_report). */
(() => {
  const q = new URLSearchParams(location.search);
  const n = (q.get('number') || q.get('n') || '').trim();
  location.replace('index.html' + (/^\d+$/.test(n) ? '?n=' + encodeURIComponent(n) : ''));
})();
