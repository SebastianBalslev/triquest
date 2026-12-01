// Siden "Byen" under Helt: træningsbyen over flere sæsoner – bygninger, retninger, kvarterer, indbyggere og torvet.
import { html, h, raw, openModal } from '../dom.js';
import { subnav, HERO_TABS } from './hero.js';
import { townSvg } from '../art/townSvg.js';
import { TOWN } from '../../config/town.js';
import { fmtNumber } from '../../util/format.js';

const SEEN_KEY = 'triquest-by-set2';

/** Bygninger, der er vokset siden sidste besøg (de animeres frem). Gemmer de nuværende niveauer. */
function grownSinceLastVisit(town) {
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}'); } catch { /* ingen lagring */ }
  const first = !Object.keys(seen).length;
  const grow = new Set();
  const now = {};
  for (const b of [...town.buildings, ...town.extras.filter((x) => x.unlocked)]) {
    const key = `${b.level}:${b.ornaments?.count ?? 0}`;
    now[b.id] = key;
    if (!first && seen[b.id] !== key) grow.add(b.id);
  }
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(now)); } catch { /* ingen lagring */ }
  return grow;
}

const unitVal = (b, v) => `${fmtNumber(Math.floor(v))} ${b.building.unit}`;
function status(b) {
  if (b.needsChoice) return 'Vælg retning for at bygge videre';
  if (b.next) return `${b.construction ? 'Byggeplads · ' : ''}Næste: ${b.next.name} – ${unitVal(b, b.value)} / ${fmtNumber(b.next.req)}`;
  if (b.ornaments) return `Højeste trin · ${b.ornaments.count} pyntedetaljer – næste ved ${fmtNumber(b.req.at(-1) + b.ornaments.next)}`;
  return 'Højeste trin';
}

function buildingRow(b) {
  return h`<li data-building="${b.id}" role="button" tabindex="0" class="${b.needsChoice ? 'needs-choice' : ''}">
    <div class="row" style="justify-content:space-between;gap:8px"><b>${b.building.name}: ${b.name}</b><span class="pill tiny">Trin ${b.level}/${b.max}</span></div>
    <div class="bar" style="height:6px;margin-top:6px"><i style="width:${Math.round(b.progress * 100)}%"></i></div>
    <div class="tiny ${b.needsChoice ? '' : 'muted'}" style="margin-top:4px">${status(b)}</div>
  </li>`;
}

export function renderTown(game) {
  const t = game.town;
  const grow = grownSinceLastVisit(t);
  const r = t.residents;
  return html`
    ${raw(subnav(HERO_TABS, 'byen'))}
    <section class="panel">
      <div class="panel-head"><h2>Træningsbyen</h2><span class="tiny muted">${t.quarters.filter((q) => q.unlocked).length} af ${t.quarters.length} kvarterer</span></div>
      <p class="tiny muted" style="margin-top:-4px">Byen vokser over flere sæsoner med din træning efter startdatoen. Tryk på en bygning.</p>
      ${raw(townSvg(t, { grow }))}
      <div class="town-residents"><b>${fmtNumber(r.count)} indbyggere</b> <span class="tiny muted">· ${r.stableWeeks} uger med stabil træning${r.next ? ` · byfest ved ${fmtNumber(r.next.n)}` : ''}</span></div>
    </section>
    <section class="panel">
      <h2>Centrum</h2>
      <ul class="town-list">${t.buildings.map(buildingRow)}</ul>
    </section>
    ${t.quarters.filter((q) => q.id !== 'centrum').map((q) => {
      const list = t.extras.filter((b) => b.quarter === q.id);
      return h`<section class="panel ${q.unlocked ? '' : 'locked-quarter'}">
        <div class="panel-head"><h2>${q.name}</h2>${q.unlocked ? '' : h`<span class="pill tiny">Niveau ${q.level}</span>`}</div>
        ${q.unlocked ? h`<ul class="town-list">${list.map((b) => (b.unlocked ? buildingRow(b) : h`<li class="locked"><b>${b.building.name}</b><div class="tiny muted">Låses op ved ${fmtNumber(b.req[0])} ${b.building.unit} (du har ${fmtNumber(Math.floor(b.value))})</div></li>`))}</ul>`
          : h`<p class="small muted">Låses op på niveau ${q.level}. Her kommer ${list.map((b) => b.building.name.toLowerCase()).join(' og ')}.</p>`}
      </section>`;
    })}
    ${t.winter ? h`<section class="panel">
      <div class="panel-head"><h2>Vinterpynt</h2><span class="pill tiny">${t.winter.count} af ${TOWN.winterDecor.pieces.length}</span></div>
      <p class="small muted">Hver uge med mindst ${TOWN.winterDecor.minActivities} aktiviteter i december–februar pynter byen lidt mere. ${t.winter.visible ? 'Pynten står i byen hele vinteren.' : 'Pynten er pakket væk og kommer frem igen til vinter.'}</p>
      ${t.winter.count ? h`<p class="small">${t.winter.pieces.map((p) => p.name).join(' · ')}</p>` : ''}
      ${t.winter.next ? h`<p class="tiny muted">Næste: ${t.winter.next.name}</p>` : h`<p class="tiny muted">Al vinterpynten er hængt op.</p>`}
    </section>` : ''}
    <section class="panel">
      <h2>Torvet</h2>
      ${t.monuments.length ? h`<ul class="history-list">${t.monuments.map((m) => h`<li><span style="background:${m.color};width:10px;height:10px;border-radius:50%;display:inline-block;margin-right:8px"></span><span style="flex:1">${m.kind === 'boss' ? 'Statue' : 'Monument'}: ${m.name}</span></li>`)}</ul>`
        : h`<p class="small muted">Besejr bosser og bestå prøvelser for at få statuer og monumenter på torvet.</p>`}
    </section>`;
}

/** Pop op for en bygning: trin, retning, næste trin og pynt. */
export function openBuilding(game, id, actions) {
  const b = [...game.town.buildings, ...game.town.extras].find((x) => x.id === id);
  if (!b) return;
  const def = b.building;
  const choose = b.needsChoice || b.branch;
  const close = openModal(html`<h2 style="margin-top:0">${def.name}</h2>
    <p><b>${b.name}</b> · trin ${b.level} af ${b.max}</p>
    ${b.next ? h`<p class="small">Næste trin: <b>${b.next.name}</b></p><div class="bar" style="height:8px"><i style="width:${Math.round(b.progress * 100)}%"></i></div><p class="tiny muted">${unitVal(b, b.value)} / ${fmtNumber(b.next.req)}</p>` : ''}
    ${b.ornaments ? h`<p class="small">Højeste trin! Hver ny pyntedetalje kræver lidt mere end den forrige.</p><div class="bar" style="height:8px"><i style="width:${Math.round(b.ornaments.progress * 100)}%"></i></div><p class="tiny muted">${b.ornaments.count} detaljer · næste om ${fmtNumber(Math.ceil(b.req.at(-1) + b.ornaments.next - b.value))} ${def.unit}</p>` : ''}
    ${choose && def.branches ? h`<h3>${b.branch ? 'Retning' : 'Vælg retning (trin 6–10)'}</h3>
      <div class="branch-choice">${def.branches.map((br) => h`<div class="branch ${b.branch?.id === br.id ? 'chosen' : ''}"><b>${br.name}</b><p class="tiny muted">${br.text}</p><p class="tiny">${br.tiers.map((n, i) => `${i + 6}. ${n}`).join(' · ')}</p>
        ${b.branch?.id === br.id ? h`<span class="pill">✓ Valgt</span>` : h`<button class="btn btn-sm ${b.branch ? '' : 'btn-primary'}" data-branch="${br.id}">${b.branch ? `Skift for ${fmtNumber(TOWN.rechoosePrice)} guld` : 'Vælg'}</button>`}</div>`)}</div>
      ${b.branch ? '' : h`<p class="tiny muted">Valget kan ikke fortrydes – kun skiftes for ${fmtNumber(TOWN.rechoosePrice)} guld.</p>`}` : ''}
    <p class="tiny muted">Trin: ${(def.branches ? [...def.tiers.slice(1), ...(b.branch ?? def.branches[0]).tiers] : def.tiers.slice(1)).map((n, i) => `${i + 1}. ${n}`).join(' · ')}</p>`);
  document.querySelectorAll('#modal-root [data-branch]').forEach((btn) => btn.addEventListener('click', async () => { close(); await actions.chooseTownBranch(id, btn.dataset.branch); }));
}

export function bindTown(root, game, actions) {
  root.querySelectorAll('[data-building]').forEach((el) => {
    const open = () => openBuilding(game, el.dataset.building, actions);
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}
