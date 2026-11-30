// Ugens kontrakt (på forsiden).
import { html, h } from '../dom.js';
import { fmtNumber } from '../../util/format.js';
import { fmtShortDate, addDays } from '../../util/date.js';

const TIER = { easy: 'Let', medium: 'Mellem', hard: 'Svær' };
const view = { confirm: null };

const reward = (c) => h`🪙 ${fmtNumber(c.reward.gold)}${c.reward.chest ? h` + 🎁 kiste` : ''}`;

function progressBar(p) {
  return h`<div class="bar" style="height:10px;margin-top:6px"><i style="width:${p.pct * 100}%;${p.completed ? 'background:var(--good)' : ''}"></i></div>
    <div class="tiny muted" style="margin-top:4px">${p.unit === 'hviledage' ? `${p.value} hviledage · ${String(p.hours ?? 0).replace('.', ',')} t træning${p.broken ? ' · brudt' : ''}` : `${fmtNumber(p.value)} / ${fmtNumber(p.target)} ${p.unit}`}</div>`;
}

export function renderContracts(game) {
  const k = game.contracts;
  const ends = addDays(k.weekStart, 6);
  if (k.chosen) {
    const c = k.chosen.contract;
    return html`<section class="panel contract chosen ${k.chosen.completed ? 'done' : ''}">
      <div class="panel-head"><h2>📜 Ugens kontrakt</h2><span class="muted small">til ${fmtShortDate(ends)}</span></div>
      <div class="contract-row"><span class="contract-icon" aria-hidden="true">${c.icon}</span>
        <div style="flex:1;min-width:0"><b>${c.name}</b><div class="small">${c.text}</div>${progressBar(k.chosen)}</div></div>
      <p class="small" style="margin:8px 0 0">${k.chosen.completed ? h`✅ Gennemført! ${reward(c)}` : h`Belønning: ${reward(c)}`}</p>
    </section>`;
  }
  return html`<section class="panel contract">
    <div class="panel-head"><h2>📜 Vælg ugens kontrakt</h2><span class="muted small">til ${fmtShortDate(ends)}</span></div>
    ${k.restOnly ? h`<p class="small rest-note">🛑 Din skaderisiko er rød. I denne uge tilbydes kun hvilekontrakter – også helte hviler.</p>` : h`<p class="small muted" style="margin-top:-4px">Vælg én. Kun ture efter dit valg tæller, så vælg tidligt i ugen. Sværere kontrakter giver mere.${k.hours != null ? ` Kravene er tilpasset din træning (${String(Math.round(k.hours * 10) / 10).replace('.', ',')} t/uge de sidste 4 uger).` : ''}</p>`}
    <div class="contract-options">${k.offered.map((o) => {
      const c = o.contract;
      const confirming = view.confirm === c.id;
      return h`<button class="contract-opt compact tier-${c.tier} ${confirming ? 'confirm' : ''}" data-contract="${c.id}">
        <span class="contract-icon" aria-hidden="true">${c.icon}</span>
        <span class="contract-body"><span class="c-title"><b>${c.name}</b><span class="pill tiny">${TIER[c.tier]}</span></span><span class="small">${c.text}</span><span class="small contract-reward">${reward(c)}</span></span>
        <span class="contract-cta">${confirming ? 'Bekræft' : 'Vælg'}</span>
      </button>`;
    })}</div>
  </section>`;
}

export function bindContracts(root, game, actions, rerender) {
  root.querySelectorAll('[data-contract]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.contract;
    if (view.confirm !== id) { view.confirm = id; rerender(); return; }
    view.confirm = null;
    await actions.chooseContract(id);
  }));
}
