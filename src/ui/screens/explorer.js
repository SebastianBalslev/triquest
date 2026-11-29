// Udforskeren (under Eventyr): kort med tåge, der forsvinder, hvor du har trænet.
// GPS forlader aldrig enheden – kun kortbillederne hentes fra OpenStreetMap.
import { html, h, raw } from '../dom.js';
import { EXPLORER } from '../../config/explorer.js';
import { cellBounds, cellCenter, regionOf } from '../../game/geo.js';
import { needsStreams } from '../components.js';
import { fmtNumber } from '../../util/format.js';

let leafletPromise = null;
/** Indlæs Leaflet (vendor/) første gang, kortet vises. */
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'vendor/leaflet/leaflet.css';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = 'vendor/leaflet/leaflet.js';
      js.onload = () => resolve(window.L);
      js.onerror = () => { leafletPromise = null; reject(new Error('Kunne ikke indlæse kortet')); };
      document.head.appendChild(js);
    });
  }
  return leafletPromise;
}

const nextBadge = (total) => EXPLORER.badges.find((n) => n > total) ?? null;

export function renderExplorer(game) {
  const ex = game.explorer;
  const zone = game.settings.privacyZone;
  const next = nextBadge(ex.total);
  return html`
    <section class="panel">
      <div class="panel-head"><h1 style="margin:0">🧭 Udforskeren</h1></div>
      <p class="small muted" style="margin:6px 0 10px">Verden er delt i felter på ca. 200 × 200 m. Tågen letter, hvor du har trænet med GPS. Hvert nyt felt giver ${EXPLORER.pointsPerCell} XP og lidt guld.</p>
      <div class="stat-tiles">
        <div class="tile"><div class="v">${fmtNumber(ex.total)}</div><div class="k">felter udforsket</div></div>
        <div class="tile"><div class="v">${fmtNumber(ex.thisWeek)}</div><div class="k">nye denne uge</div></div>
        <div class="tile"><div class="v">${fmtNumber(ex.regions)}</div><div class="k">områder</div></div>
      </div>
      ${next ? h`<div style="margin-top:10px"><div class="small">Næste badge ved <b>${fmtNumber(next)}</b> felter</div><div class="bar" style="height:8px;margin-top:4px"><i style="width:${(ex.total / next) * 100}%"></i></div></div>` : ''}
    </section>
    ${ex.total ? h`<div class="explore-map-wrap"><div id="explore-map" class="explore-map" role="region" aria-label="Kort over udforskede felter"></div><div id="explore-fallback" class="explore-fallback" hidden></div></div>
      <section class="panel" id="privatzone">
        <h2>🔒 Privatzone</h2>
        <p class="small muted">Skjul felterne omkring fx dit hjem på kortet. Din GPS forlader aldrig din enhed; kortbillederne hentes fra OpenStreetMap ud fra det område, du kigger på.</p>
        ${zone ? h`<p class="small">Aktiv: radius <b>${fmtNumber(zone.radius)} m</b> (vist som stiplet cirkel). Felterne i zonen tæller stadig med.</p>` : h`<p class="small">Ingen privatzone.</p>`}
        <div class="row">
          <label class="small" for="pz-radius">Radius</label>
          <select id="pz-radius" class="pz-select">${EXPLORER.privacyRadii.map((r) => h`<option value="${r}" ${(zone?.radius ?? 500) === r ? 'selected' : ''}>${fmtNumber(r)} m</option>`)}</select>
          <button class="btn btn-sm btn-primary" id="pz-set">📍 Sæt ved kortets midte</button>
          ${zone ? h`<button class="btn btn-sm" id="pz-clear">Fjern</button>` : ''}
        </div>
      </section>`
      : raw(needsStreams('Udforskeren bruger GPS-ruterne i dine dataserier.'))}`;
}

/** Tegn felterne på et tomt lærred (uden kortbilleder, fx offline). */
function drawFallback(el, cells, zone) {
  el.hidden = false;
  const W = el.clientWidth || 340;
  const H = 360;
  const canvas = document.createElement('canvas');
  canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
  canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const ctx = canvas.getContext('2d');
  ctx.scale(devicePixelRatio, devicePixelRatio);
  const bs = cells.map((id) => cellBounds(id));
  const s = Math.min(...bs.map((b) => b.south)); const n = Math.max(...bs.map((b) => b.north));
  const w = Math.min(...bs.map((b) => b.west)); const e = Math.max(...bs.map((b) => b.east));
  const k = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const scale = Math.min((W - 20) / ((e - w) * k || 1e-6), (H - 20) / (n - s || 1e-6));
  const x = (lon) => 10 + (lon - w) * k * scale;
  const y = (lat) => H - 10 - (lat - s) * scale;
  ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#00a888';
  for (const b of bs) ctx.fillRect(x(b.west), y(b.north), Math.max(1, (b.east - b.west) * k * scale), Math.max(1, (b.north - b.south) * scale));
  el.innerHTML = '<p class="small muted" style="margin:0 0 8px">Ingen forbindelse til kortet – viser dine felter på et tomt lærred.</p>';
  el.appendChild(canvas);
}

let map = null;
export async function bindExplorer(root, game, actions) {
  const el = root.querySelector('#explore-map');
  if (!el) return;
  const cells = game.explorer.visible;
  const zone = game.settings.privacyZone;
  root.querySelector('#pz-set')?.addEventListener('click', () => {
    const radius = Number(root.querySelector('#pz-radius').value);
    const c = map ? map.getCenter() : (cells.length ? cellCenter(cells[0]) : null);
    if (!c) return;
    actions.setPrivacyZone({ lat: Math.round(c.lat * 1e5) / 1e5, lon: Math.round((c.lng ?? c.lon) * 1e5) / 1e5, radius });
  });
  root.querySelector('#pz-clear')?.addEventListener('click', () => actions.setPrivacyZone(null));
  const fallback = root.querySelector('#explore-fallback');
  if (!navigator.onLine) { el.hidden = true; drawFallback(fallback, cells, zone); return; }
  let L;
  try { L = await loadLeaflet(); } catch { el.hidden = true; drawFallback(fallback, cells, zone); return; }
  if (!el.isConnected) return;
  map?.remove();
  map = L.map(el, { preferCanvas: true, zoomControl: true, attributionControl: true });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  let loaded = false; let errors = 0;
  L.tileLayer(EXPLORER.tiles.url, { maxZoom: EXPLORER.tiles.maxZoom, attribution: EXPLORER.tiles.attribution })
    .on('tileload', () => { loaded = true; })
    .on('tileerror', () => { errors++; })
    .addTo(map);
  setTimeout(() => { if (!loaded && errors > 0 && el.isConnected) { el.hidden = true; drawFallback(fallback, cells, zone); } }, 5000);
  // Tågen: en mørk flade over hele verden med et hul for hvert udforsket felt.
  const world = [[-85, -180], [-85, 180], [85, 180], [85, -180]];
  const holes = cells.map((id) => { const b = cellBounds(id); return [[b.south, b.west], [b.north, b.west], [b.north, b.east], [b.south, b.east]]; });
  L.polygon([world, ...holes], { stroke: false, fillColor: '#0b1020', fillOpacity: 0.72, interactive: false }).addTo(map);
  // Udforskede felter farves svagt, så de kan ses, også når man zoomer ud.
  for (const hole of holes) L.rectangle([hole[0], hole[2]], { stroke: false, fillColor: '#00a888', fillOpacity: 0.28, interactive: false }).addTo(map);
  if (zone) L.circle([zone.lat, zone.lon], { radius: zone.radius, color: '#facc15', weight: 2, dashArray: '6 6', fill: false, interactive: false }).addTo(map);
  if (cells.length) {
    // Zoom ind på det område (ca. 10 × 10 km), hvor du har flest felter – typisk dit hjemområde.
    const count = new Map();
    for (const id of cells) count.set(regionOf(id), (count.get(regionOf(id)) ?? 0) + 1);
    const home = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const bs = cells.filter((id) => regionOf(id) === home).map((id) => cellBounds(id));
    map.fitBounds([[Math.min(...bs.map((b) => b.south)), Math.min(...bs.map((b) => b.west))], [Math.max(...bs.map((b) => b.north)), Math.max(...bs.map((b) => b.east))]], { padding: [20, 20], maxZoom: 14 });
  } else {
    map.setView([EXPLORER.defaultCenter.lat, EXPLORER.defaultCenter.lon], EXPLORER.defaultCenter.zoom);
  }
}
