// Kister (under Helt) og åbningsanimationen.
import { html, h, raw } from '../dom.js';
import { CHESTS } from '../../config/chests.js';
import { cosmeticById, COSMETIC_KINDS } from '../../config/cosmetics.js';
import { gearById, GEAR_RARITY } from '../../config/gear.js';
import { gearIcon } from '../art/gearIcons.js';
import { fmtNumber } from '../../util/format.js';
import { fmtDate } from '../../util/date.js';
import { countUp, wait } from '../fx.js';
import { subnav, HERO_TABS } from './hero.js';

const RARITY_NAME = { common: 'almindelig', rare: 'sjælden', epic: 'episk', legendary: 'legendarisk' };

export function describeResult(r) {
  if (!r) return { icon: '❔', name: 'Ukendt', sub: '' };
  if (r.kind === 'gold') return { icon: '🪙', name: `${fmtNumber(r.amount)} guld`, sub: r.duplicate ? 'Du havde allerede alt i puljen – byttet til guld' : '', rarity: 'common' };
  if (r.kind === 'cosmetic') {
    const c = cosmeticById(r.id);
    const kind = COSMETIC_KINDS.find((k) => k.id === c?.kind);
    return { icon: c?.kind === 'hat' ? c.value : kind?.icon ?? '✨', name: c?.name ?? r.id, sub: `${kind?.name ?? 'Kosmetik'} · ${GEAR_RARITY[c?.rarity]?.name ?? ''}`, rarity: c?.rarity };
  }
  const g = gearById(r.id);
  return { icon: g?.icon ?? '🎒', svg: g ? gearIcon(g, { size: 56 }) : null, name: g?.name ?? r.id, sub: `Udstyr · ${GEAR_RARITY[g?.rarity]?.name ?? ''} · ${g?.text ?? ''}`, rarity: g?.rarity };
}

function oddsTable(tier) {
  const c = CHESTS[tier];
  return h`<details class="odds"><summary>${c.icon} ${c.name}: sandsynligheder</summary>
    <table class="data"><tbody>${c.table.map((r) => h`<tr><td>${r.kind === 'gold' ? `Guld (${r.min}–${r.max})` : `${r.kind === 'gear' ? 'Udstyr' : 'Kosmetik'} (${RARITY_NAME[r.rarity]})`}</td><td>${r.chance} %</td></tr>`)}</tbody></table></details>`;
}

export function renderChests(game) {
  const unopened = game.chests.unopened;
  const opened = game.chests.list.filter((c) => c.opened).sort((a, b) => b.opened.at - a.opened.at);
  return html`
    ${raw(subnav(HERO_TABS, 'kister'))}
    <section class="panel">
      <h1>🎁 Kister</h1>
      <p class="small muted">Du får kister for besejrede bosser, prøvelser og nogle kontrakter. Indholdet er tilfældigt: guld, udstyr eller kosmetik. Ejer du allerede genstanden, får du guld i stedet.</p>
      ${unopened.length ? h`<div class="chest-grid">${unopened.map((c) => h`<button class="chest-btn tier-${c.tier}" data-open-chest="${c.id}">
          <span class="chest-icon" aria-hidden="true">${CHESTS[c.tier].icon}</span><b>${CHESTS[c.tier].name}</b><span class="tiny muted">${c.label}</span><span class="contract-cta">Åbn</span></button>`)}</div>`
        : h`<p class="small">Ingen uåbnede kister lige nu. Besejr en boss, gennemfør en prøvelse eller en svær kontrakt.</p>`}
    </section>
    <section class="panel">
      <h2>Sandsynligheder</h2>
      <p class="small muted">Det er helt åbent, hvad du kan få.</p>
      ${Object.keys(CHESTS).map((t) => oddsTable(t))}
    </section>
    ${opened.length ? h`<section class="panel"><h2>Åbnede kister</h2><ul class="history-list">${opened.slice(0, 12).map((c) => {
      const d = describeResult(c.opened.result);
      return h`<li><span aria-hidden="true">${CHESTS[c.tier].icon}</span><span style="flex:1">${d.svg ? raw(d.svg.replace('width="56" height="56"', 'width="20" height="20"')) : d.icon} ${d.name}<br><span class="tiny muted">${c.label}</span></span><span class="tiny muted">${fmtDate(c.opened.at)}</span></li>`;
    })}</ul></section>` : ''}`;
}

/** Åbningsanimation: kisten rystes, springer op og viser indholdet. */
export function playChestOpening(chest, result, hooks = {}) {
  return new Promise((resolve) => {
    const d = describeResult(result);
    const root = document.createElement('div');
    root.className = 'reveal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.innerHTML = html`<div class="rv-stage">
      <div class="rv-kicker">${CHESTS[chest.tier].name}</div>
      <div class="chest-anim"><span class="chest-big">${CHESTS[chest.tier].icon}</span></div>
      <div class="chest-loot" hidden>
        <div class="loot-icon rv-rarity pop" data-rarity="${d.rarity ?? 'common'}">${d.svg ? raw(d.svg) : d.icon}</div>
        <div class="rv-title">${result.kind === 'gold' ? h`<span data-gold>0</span> guld` : d.name}</div>
        <div class="rv-sub">${d.sub}</div>
      </div>
      <div class="particles" hidden aria-hidden="true">${Array.from({ length: 18 }, (_, i) => h`<i style="--i:${i}"></i>`)}</div>
    </div><button class="btn btn-primary rv-next" type="button" hidden>Fedt!</button>`;
    document.body.appendChild(root);
    const chestEl = root.querySelector('.chest-anim');
    (async () => {
      for (let i = 0; i < 3; i++) { chestEl.classList.remove('shake'); void chestEl.offsetWidth; chestEl.classList.add('shake'); hooks.onEffect?.('hit'); await wait(450); }
      chestEl.classList.add('burst');
      await wait(250);
      chestEl.hidden = true;
      root.querySelector('.chest-loot').hidden = false;
      root.querySelector('.particles').hidden = false;
      hooks.onEffect?.(d.rarity === 'epic' || d.rarity === 'legendary' ? 'levelUp' : result.kind === 'gold' ? 'coin' : 'rare');
      if (d.rarity === 'epic' || d.rarity === 'legendary') hooks.onEffect?.('fanfare');
      const g = root.querySelector('[data-gold]');
      if (g) countUp(g, 0, result.amount);
      const btn = root.querySelector('.rv-next');
      btn.hidden = false; btn.focus();
      btn.addEventListener('click', () => { root.remove(); resolve(); });
    })();
  });
}
