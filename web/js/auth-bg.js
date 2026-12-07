/* CallSliven — the blurred map behind the log-in and second-factor pages.
   These pages do not load common.js, so the tile choice is repeated here in short (same order as CS.tiles:
   MapTiler with the key from config.js, otherwise CARTO). The map is only a background: nothing can be clicked. */
(() => {
  const el = document.getElementById('bgmap');
  if (!el || !window.L) return;
  const cfg = window.CS_CONFIG || {};
  const map = L.map(el, { zoomControl:false, attributionControl:false, dragging:false, scrollWheelZoom:false, doubleClickZoom:false,
    boxZoom:false, keyboard:false, touchZoom:false, tap:false, inertia:false }).setView([42.6824, 26.3229], 15);
  const carto = () => L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', { subdomains:'abcd', maxZoom:19 }).addTo(map);
  if (!cfg.MAPTILER_KEY) { carto(); return; }
  let errors = 0, loaded = 0;
  const mt = L.tileLayer(`https://api.maptiler.com/maps/${cfg.MAPTILER_STYLE || 'streets-v2'}/256/{z}/{x}/{y}.png?key=${cfg.MAPTILER_KEY}`, { maxZoom:20 }).addTo(map);
  mt.on('tileload', () => { loaded++; });
  mt.on('tileerror', () => { if (++errors >= 4 && !loaded) { map.removeLayer(mt); carto(); } });
})();
