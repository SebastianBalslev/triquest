import { html, h } from '../dom.js';
import { fmtDate } from '../../util/date.js';
import { fmtNumber } from '../../util/format.js';

export function renderBadges(game) {
  const earned = game.badges.filter((b) => b.earned).sort((a, b) => b.at - a.at);
  const locked = game.badges.filter((b) => !b.earned);
  const badge = (b) => (b.secret && !b.earned ? h`<article class="badge locked secret" style="--b:#64748b">
    <div class="badge-icon" aria-hidden="true">❔</div><h3>???</h3><p>Et hemmeligt badge. Hvad mon det kræver?</p><span class="pill">🔒 Hemmeligt</span></article>` : h`<article class="badge ${b.earned ? '' : 'locked'}" style="--b:${b.color}">
    <div class="badge-icon" aria-hidden="true">${b.icon}</div>
    <h3>${b.name}</h3>
    <p>${b.description}</p>
    ${b.earned ? h`<span class="pill">✓ ${fmtDate(b.at)}</span>`
      : b.progress ? h`<div class="bar" role="meter" aria-label="Fremgang" aria-valuenow="${b.progress[0]}" aria-valuemax="${b.progress[1]}"><i style="width:${Math.min(100, (b.progress[0] / b.progress[1]) * 100)}%"></i></div>
        <div class="tiny muted" style="margin-top:4px">${fmtNumber(b.progress[0], b.progress[0] % 1 ? 1 : 0)} / ${fmtNumber(b.progress[1])}</div>` : h`<span class="pill">🔒 Låst</span>`}
  </article>`);
  return html`
    <h1>Badges</h1>
    <p class="muted small">${earned.length} af ${game.badges.length} låst op · ${game.badges.filter((b) => b.secret && !b.earned).length} hemmelige tilbage.</p>
    <div class="badge-grid">${earned.map(badge)}${locked.map(badge)}</div>`;
}
