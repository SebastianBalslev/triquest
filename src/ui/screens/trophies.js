// Fanen "Trofæer" under Helt: cykler, boss-trofæer og Hall of Fame samlet.
import { html, h, raw } from '../dom.js';
import { subnav, HERO_TABS } from './hero.js';
import { bikeSvg } from '../bikeSvg.js';
import { BOSSES } from '../../config/bosses.js';
import { renderHallOfFame } from './finale.js';
import { fmtNumber } from '../../util/format.js';
import { fmtDate } from '../../util/date.js';

export function renderTrophies(game) {
  const bikes = game.workshop.bikes.filter((b) => b.owned);
  const won = game.bosses.history.filter((b) => b.defeated && b.counts !== false);
  const byBoss = new Map();
  for (const b of won) {
    const e = byBoss.get(b.boss.id) ?? { count: 0, last: 0 };
    byBoss.set(b.boss.id, { count: e.count + 1, last: Math.max(e.last, b.defeatedAt ?? 0) });
  }
  const badges = game.badges.filter((b) => b.earned).length;
  return html`
    ${raw(subnav(HERO_TABS, 'trofaeer'))}
    <section class="panel trophy-sum">
      <div class="tile"><div class="v">${bikes.length}</div><div class="k">Cykler</div></div>
      <div class="tile"><div class="v">${won.length}</div><div class="k">Bosser fældet</div></div>
      <div class="tile"><div class="v">${badges}</div><div class="k">Badges</div></div>
      <div class="tile"><div class="v">${game.races.length}</div><div class="k">Løb</div></div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>🚲 Cykelstalden</h2><a href="#vaerksted">Værkstedet →</a></div>
      <div class="trophy-bikes">${bikes.map((b) => h`<figure class="trophy-bike">${raw(bikeSvg(b, { small: true, name: game.settings.playerName, uid: `t-${b.bike.id}` }))}
        <figcaption><b>${b.bike.name}</b><br><span class="tiny muted">Mesterskab ${b.mastery.level} · ${fmtNumber(Math.round(b.km))} km</span></figcaption></figure>`)}</div>
    </section>
    <section class="panel">
      <h2>🏆 Boss-trofæer</h2>
      <div class="trophy-grid">${BOSSES.map((boss) => {
        const t = byBoss.get(boss.id);
        return h`<div class="trophy ${t ? '' : 'locked'}" style="--boss:${boss.color}" title="${t ? `${boss.name} – senest ${fmtDate(t.last)}` : 'Ikke besejret endnu'}">
          <span class="trophy-icon" aria-hidden="true">${t ? boss.icon : '❔'}</span><span class="tiny">${t ? boss.name : '???'}</span>${t && t.count > 1 ? h`<span class="trophy-count">×${t.count}</span>` : ''}</div>`;
      })}</div>
    </section>
    ${raw(renderHallOfFame(game))}
    ${game.races.length ? '' : h`<section class="panel"><h2>🏛️ Hall of Fame</h2><p class="small muted">Dine løb gemmes her med tid og karakter, når du har gennemført løbsdagen.</p></section>`}`;
}
