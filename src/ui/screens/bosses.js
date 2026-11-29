import { html, h } from '../dom.js';
import { fmtNumber } from '../../util/format.js';
import { fmtShortDate, addDays } from '../../util/date.js';

const unitName = { min: 'min', m: 'm', hm: 'højdemeter', bricks: 'bricks', pas: 'pas' };

function bossPanel(r) {
  const b = r.boss;
  return h`<article class="panel boss ${r.defeated ? 'defeated' : ''}" style="--boss:${b.color}">
    <div class="boss-head">
      <div class="boss-icon" aria-hidden="true">${b.icon}</div>
      <div><h2 style="margin:0">${b.name}</h2><p class="small muted" style="margin:2px 0 0">${b.description}</p></div>
    </div>
    <div class="hp">
      <div class="bar" role="meter" aria-label="${b.name} HP" aria-valuemin="0" aria-valuemax="${r.hp}" aria-valuenow="${r.remaining}"><i style="width:${(1 - r.pct) * 100}%"></i></div>
      <div class="hp-text"><span>❤️ ${fmtNumber(r.remaining)} / ${fmtNumber(r.hp)} ${unitName[b.unit] ?? b.unit}</span><span>⚔️ ${fmtNumber(r.damage)} skade</span></div>
    </div>
    <p class="small" style="margin:8px 0 0">${r.defeated ? h`<span class="pill" style="background:var(--good);color:#052e16">✓ Besejret</span> ` : ''}🏆 Belønning: <b>${b.reward} point</b>${b.aggregate === 'max' ? ' · kun din bedste tur tæller' : ''}</p>
  </article>`;
}

export function renderBosses(game, now = Date.now()) {
  const week = game.bosses.weeks.find((w) => w.current);
  const daysLeft = week ? Math.max(0, Math.ceil((addDays(week.weekStart, 7) - now) / 86400000)) : 0;
  const past = game.bosses.weeks.filter((w) => !w.current).reverse();
  const won = game.bosses.history.filter((b) => b.defeated).length;
  return html`
    <h1>Ugens bosser</h1>
    <p class="muted small">Nye bosser hver mandag. ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dage'} tilbage af denne uge. Al din træning i ugen gør skade.</p>
    ${(week?.results ?? []).map(bossPanel)}
    <section class="panel">
      <div class="panel-head"><h2>Tidligere uger</h2><span class="muted small">${won} af ${game.bosses.history.length - (week?.results.length ?? 0)} besejret</span></div>
      ${past.length ? h`<ul class="history-list">${past.map((w) => h`<li>
        <span class="muted small" style="width:64px">${fmtShortDate(w.weekStart)}</span>
        <span style="flex:1">${w.results.map((r) => h`<span title="${r.boss.name}: ${r.defeated ? 'besejret' : 'slap væk'}" style="margin-right:8px;${r.defeated ? '' : 'opacity:.4;filter:grayscale(1)'}">${r.boss.icon}</span>`)}</span>
        <span class="small">${w.results.filter((r) => r.defeated).length}/${w.results.length}</span></li>`)}</ul>`
        : h`<p class="muted small">Ingen tidligere uger endnu.</p>`}
    </section>`;
}
