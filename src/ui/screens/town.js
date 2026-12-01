// Siden "Byen" under Helt: træningsbyen, bygningernes niveauer og monumenterne.
import { html, h, raw, openModal } from '../dom.js';
import { subnav, HERO_TABS } from './hero.js';
import { townSvg } from '../art/townSvg.js';
import { fmtNumber } from '../../util/format.js';

const SEEN_KEY = 'triquest-by-set';
const keyOf = (d, b) => `${d.season}:${b.id}`;

/** Bygninger, der er vokset siden sidste besøg (de animeres frem). Gemmer de nuværende niveauer. */
function grownSinceLastVisit(town) {
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}'); } catch { /* ingen lagring */ }
  const first = !Object.keys(seen).length;
  const grow = new Set();
  const now = {};
  for (const d of town.districts) for (const b of d.buildings) {
    now[keyOf(d, b)] = b.level;
    if (!first && b.level > (seen[keyOf(d, b)] ?? 0)) grow.add(keyOf(d, b));
  }
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(now)); } catch { /* ingen lagring */ }
  return grow;
}

const progressText = (b) => (b.next ? `${fmtNumber(Math.floor(b.value ?? 0))} / ${fmtNumber(b.next.req)} ${b.building.unit}` : 'Højeste trin');

export function renderTown(game) {
  const t = game.town;
  const grow = grownSinceLastVisit(t);
  const cur = t.current;
  return html`
    ${raw(subnav(HERO_TABS, 'byen'))}
    <section class="panel">
      <div class="panel-head"><h2>Træningsbyen</h2><span class="tiny muted">${t.districts.length > 1 ? `${t.districts.length} kvarterer` : 'Kvarter 1'}</span></div>
      <p class="tiny muted" style="margin-top:-4px">Byen vokser med din træning efter startdatoen: svømme-, cykel- og løbe-km samt hviledage. Bosser og prøvelser giver statuer på torvet. Tryk på en bygning.</p>
      ${raw(townSvg(t, { grow }))}
    </section>
    <section class="panel">
      <h2>Bygninger${t.districts.length > 1 ? ` – kvarter ${cur.season}` : ''}</h2>
      <ul class="town-list">${cur.buildings.map((b) => h`<li data-building="${b.id}" data-district="${cur.season}" role="button" tabindex="0">
        <div class="row" style="justify-content:space-between"><b>${b.building.name}: ${b.name}</b><span class="pill tiny">Trin ${b.level}/5</span></div>
        <div class="bar" style="height:6px;margin-top:6px"><i style="width:${Math.round(b.progress * 100)}%"></i></div>
        <div class="tiny muted" style="margin-top:4px">${b.next ? `Næste: ${b.next.name} – ${progressText(b)}` : 'Fuldt udbygget'}</div>
      </li>`)}</ul>
    </section>
    <section class="panel">
      <h2>Torvet</h2>
      ${cur.monuments.length ? h`<ul class="history-list">${cur.monuments.map((m) => h`<li><span class="dot" style="background:${m.color};width:10px;height:10px;border-radius:50%;display:inline-block;margin-right:8px"></span><span style="flex:1">${m.kind === 'boss' ? 'Statue' : 'Monument'}: ${m.name}</span></li>`)}</ul>`
        : h`<p class="small muted">Besejr bosser og bestå prøvelser for at få statuer og monumenter på torvet.</p>`}
    </section>`;
}

/** Pop op for en bygning: niveau, næste trin og fremgang. */
export function openBuilding(game, id, season) {
  const d = game.town.districts.find((x) => String(x.season) === String(season)) ?? game.town.current;
  const b = d.buildings.find((x) => x.id === id);
  if (!b) return;
  const full = b.building ? b : { ...b, building: game.town.current.buildings.find((x) => x.id === id).building };
  openModal(html`<h2 style="margin-top:0">${full.building.name}</h2>
    <p><b>${b.name}</b> · trin ${b.level} af 5${d !== game.town.current ? ` (kvarter ${d.season}, en tidligere sæson)` : ''}</p>
    ${d === game.town.current ? (b.next ? h`<p class="small">Næste trin: <b>${b.next.name}</b></p>
      <div class="bar" style="height:8px"><i style="width:${Math.round(b.progress * 100)}%"></i></div>
      <p class="tiny muted">${progressText(b)}</p>` : h`<p class="small">Fuldt udbygget. Flot!</p>`) : ''}
    <p class="tiny muted">Trin: ${full.building.tiers.slice(1).map((n, i) => `${i + 1}. ${n}`).join(' · ')}</p>`);
}

export function bindTown(root, game) {
  root.querySelectorAll('[data-building]').forEach((el) => {
    const open = () => openBuilding(game, el.dataset.building, el.dataset.district);
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}
