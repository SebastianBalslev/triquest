import { html, h } from '../dom.js';
import { fmtNumber } from '../../util/format.js';
import { fmtShortDate, addDays } from '../../util/date.js';

const unitName = { min: 'min', m: 'm', hm: 'højdemeter', bricks: 'bricks', pas: 'pas' };
const view = { confirm: null };

/** Bossens replik efter hvor langt kampen er. */
export function bossQuote(r) {
  const q = r.boss.quote;
  if (!q) return '';
  if (r.defeated) return q.defeat;
  return r.pct >= 0.5 ? q.half : q.start;
}

function hpBar(r) {
  const b = r.boss;
  return h`<div class="hp">
    <div class="bar" role="meter" aria-label="${b.name} HP" aria-valuemin="0" aria-valuemax="${r.hp}" aria-valuenow="${r.remaining}"><i style="width:${(1 - r.pct) * 100}%"></i></div>
    <div class="hp-text"><span>❤️ ${fmtNumber(r.remaining)} / ${fmtNumber(r.hp)} ${unitName[b.unit] ?? b.unit}</span><span>⚔️ ${fmtNumber(r.damage)} skade${r.healed ? ` · 💚 helet ${fmtNumber(r.healed)}` : ''}</span></div>
  </div>`;
}

function bossPanel(r, { big = false, dim = false } = {}) {
  const b = r.boss;
  return h`<article class="panel boss ${r.defeated ? 'defeated' : ''} ${big ? 'boss-big' : ''} ${dim ? 'boss-dim' : ''}" style="--boss:${b.color}">
    <div class="boss-head">
      <div class="boss-icon" aria-hidden="true">${r.defeated ? '💀' : b.icon}</div>
      <div><h2 style="margin:0">${b.name}</h2><p class="small muted" style="margin:2px 0 0">${b.description}</p></div>
    </div>
    ${b.quote ? h`<p class="boss-quote">“${bossQuote(r)}”</p>` : ''}
    ${b.ability ? h`<p class="small boss-ability">✨ <b>Særevne:</b> ${b.ability.text}</p>` : ''}
    ${hpBar(r)}
    <p class="small" style="margin:8px 0 0">${r.defeated ? h`<span class="pill" style="background:var(--good);color:#052e16">✓ Besejret</span> ` : ''}🏆 ${b.reward} point · 🪙 guld · 🎁 kiste${b.aggregate === 'max' ? ' · kun din bedste tur tæller' : ''}</p>
  </article>`;
}

function choiceCard(r) {
  const b = r.boss;
  const confirming = view.confirm === b.id;
  return h`<button class="boss-choice ${confirming ? 'confirm' : ''}" style="--boss:${b.color}" data-boss="${b.id}">
    <span class="boss-icon" aria-hidden="true">${b.icon}</span>
    <b>${b.name}</b>
    <span class="small boss-quote">“${b.quote?.start ?? ''}”</span>
    <span class="small muted">${b.description}</span>
    <span class="small boss-ability">✨ ${b.ability?.text ?? ''}</span>
    <span class="tiny muted">❤️ ${fmtNumber(r.hp)} ${unitName[b.unit] ?? b.unit}${r.damage ? ` · allerede ${fmtNumber(r.damage)} skade` : ''}</span>
    <span class="contract-cta">${confirming ? 'Tryk igen for at kæmpe' : 'Vælg denne boss'}</span>
  </button>`;
}

export function renderBosses(game, now = Date.now()) {
  const week = game.bosses.currentWeek;
  const daysLeft = week ? Math.max(0, Math.ceil((addDays(week.weekStart, 7) - now) / 86400000)) : 0;
  const past = game.bosses.weeks.filter((w) => !w.current).reverse();
  const counted = game.bosses.history.filter((b) => b.counts && !b.current);
  const won = counted.filter((b) => b.defeated).length;
  let body;
  if (!week) body = '';
  else if (!week.newRules) body = week.results.map((r) => bossPanel(r));
  else if (!week.chosenId) {
    body = h`<p class="small">Vælg den boss, du vil kæmpe mod i denne uge. Vælger du ikke, tæller den boss, du kommer tættest på at besejre.</p>
      <div class="boss-choices">${week.results.map(choiceCard)}</div>`;
  } else {
    const chosen = week.results.find((r) => r.boss.id === week.chosenId);
    const others = week.results.filter((r) => r.boss.id !== week.chosenId);
    body = h`${bossPanel(chosen, { big: true })}
      <p class="tiny muted">Ikke valgt i denne uge: ${others.map((r) => `${r.boss.icon} ${r.boss.name}`).join(' · ')}</p>`;
  }
  return html`
    <h1>Ugens boss</h1>
    <p class="muted small">Nye bosser hver mandag. ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dage'} tilbage af denne uge. Al din træning i ugen gør skade – men pas på bossens særevne.${game.bosses.currentWeek?.scale != null && game.contracts.hours != null ? ` Bossernes liv er tilpasset din træning (${fmtNumber(game.contracts.hours, 1)} t/uge de sidste 4 uger).` : ''}</p>
    ${body}
    <section class="panel">
      <div class="panel-head"><h2>Tidligere uger</h2><span class="muted small">${won} af ${counted.length} besejret</span></div>
      ${past.length ? h`<ul class="history-list">${past.map((w) => h`<li>
        <span class="muted small" style="width:64px">${fmtShortDate(w.weekStart)}</span>
        <span style="flex:1">${w.results.filter((r) => r.counts).map((r) => h`<span title="${r.boss.name}: ${r.defeated ? 'besejret' : 'slap væk'}${w.auto ? ' (valgt automatisk)' : ''}" style="margin-right:8px;${r.defeated ? '' : 'opacity:.4;filter:grayscale(1)'}">${r.boss.icon}</span>`)}${w.auto ? h`<span class="tiny muted">auto</span>` : ''}</span>
        <span class="small">${w.results.filter((r) => r.counts && r.defeated).length}/${w.results.filter((r) => r.counts).length}</span></li>`)}</ul>`
        : h`<p class="muted small">Ingen tidligere uger endnu.</p>`}
    </section>`;
}

export function bindBosses(root, actions, rerender) {
  root.querySelectorAll('[data-boss]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.boss;
    if (view.confirm !== id) { view.confirm = id; rerender(); return; }
    view.confirm = null;
    await actions.chooseBoss(id);
  }));
}
