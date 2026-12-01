import { html, h, raw } from '../dom.js';
import { emptyState } from '../components.js';
import { xpBar } from '../components.js';
import { townSvg } from '../art/townSvg.js';
import { ACWR_STATUS } from '../../config/load.js';
import { renderContracts } from './contracts.js';
import { MENTOR } from '../../config/story.js';
import { renderFinale, renderNewSeason } from './finale.js';
import { SEASONS } from '../../config/seasons.js';
import { SPORTS } from '../../config/distances.js';
import { fmtDate, fmtShortDate } from '../../util/date.js';
import { fmtNumber } from '../../util/format.js';
import { BOSSES } from '../../config/bosses.js';
import { GEAR } from '../../config/gear.js';
import { BIKES } from '../../config/bikes.js';

const SEASON_COLOR = { base: '#64748b', build: '#e76624', peak: '#a78bfa', taper: '#00a888' };

/** Rejsekortet: etaperne slanger sig i rækker af 5 (frem og tilbage). */
function journeyMap(journey, classIcon) {
  const stages = journey.stages;
  if (!stages.length) return '';
  const perRow = 5;
  const W = 340;
  const rowH = 78;
  const xs = Array.from({ length: perRow }, (_, i) => 34 + i * ((W - 68) / (perRow - 1)));
  const pos = stages.map((s, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const x = row % 2 === 0 ? xs[col] : xs[perRow - 1 - col];
    return { x, y: 34 + row * rowH, s };
  });
  const H = pos.at(-1).y + 44;
  let path = `M${pos[0].x},${pos[0].y}`;
  for (let i = 1; i < pos.length; i++) {
    const a = pos[i - 1];
    const b = pos[i];
    if (a.y === b.y) path += ` L${b.x},${b.y}`;
    else {
      const dir = a.x > W / 2 ? 1 : -1;
      path += ` C${a.x + dir * 40},${a.y} ${b.x + dir * 40},${b.y} ${b.x},${b.y}`;
    }
  }
  const currentIdx = pos.findIndex((p) => p.s.status === 'current');
  const doneUntil = currentIdx === -1 ? (stages.at(-1).status === 'done' ? pos.length - 1 : 0) : currentIdx;
  const nodes = pos.map(({ x, y, s }, i) => {
    const color = SEASON_COLOR[s.season];
    const done = s.status === 'done';
    const cur = s.status === 'current';
    if (s.isRace) {
      return `<g class="map-node"><circle cx="${x}" cy="${y}" r="17" fill="var(--accent)" stroke="var(--surface)" stroke-width="3"/>
        <text x="${x}" y="${y + 6}" text-anchor="middle" font-size="17">🏁</text>
        <text class="map-label" x="${x}" y="${y + 32}" text-anchor="middle" font-weight="700" fill="var(--accent)">Løbsdag</text></g>`;
    }
    const r = cur ? 13 : 10;
    return `<g class="map-node">
      ${cur ? `<circle class="map-pulse" cx="${x}" cy="${y}" r="15" fill="${color}"/>` : ''}
      <circle cx="${x}" cy="${y}" r="${r}" fill="${done || cur ? color : 'var(--surface)'}" stroke="${color}" stroke-width="2.5"/>
      ${done ? `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="#fff" font-weight="800">${s.points >= 600 ? '★' : '✓'}</text>` : ''}
      ${cur ? `<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="15">${classIcon}</text>` : ''}
      <text class="map-label" x="${x}" y="${y + 27}" text-anchor="middle">${fmtShortDate(s.weekStart)}</text>
      <title>${s.name} · uge fra ${fmtShortDate(s.weekStart)} · ${fmtNumber(s.points)} point</title></g>`;
  }).join('');
  // Tilbagelagt vej tegnes stærkere: klip stien ved den aktuelle etape.
  let donePath = `M${pos[0].x},${pos[0].y}`;
  for (let i = 1; i <= doneUntil; i++) {
    const a = pos[i - 1]; const b = pos[i];
    if (a.y === b.y) donePath += ` L${b.x},${b.y}`;
    else { const dir = a.x > W / 2 ? 1 : -1; donePath += ` C${a.x + dir * 40},${a.y} ${b.x + dir * 40},${b.y} ${b.x},${b.y}`; }
  }
  return `<div class="map-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Rejsen mod løbsdagen: ${stages.length} etaper">
    <path d="${path}" fill="none" stroke="var(--surface-3)" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 10"/>
    <path d="${donePath}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" opacity=".8"/>
    ${nodes}</svg></div>`;
}

function homeBoss(game) {
  const w = game.bosses.currentWeek;
  if (!w) return '';
  if (w.newRules && !w.chosenId) return h`<p class="small">Tre bosser venter: ${w.results.map((r) => `${r.boss.icon} ${r.boss.name}`).join(' · ')}. <a href="#eventyr">Vælg din modstander →</a></p>`;
  const list = w.results.filter((r) => r.counts);
  return h`${list.map((b) => h`<div class="row" style="margin-bottom:8px">
      <span style="font-size:1.4rem" aria-hidden="true">${b.defeated ? '💀' : b.boss.icon}</span>
      <div style="flex:1;min-width:0"><div class="small"><b>${b.boss.name}</b> <span class="muted">${b.defeated ? 'besejret!' : `${fmtNumber(b.remaining)} ${b.boss.unit} HP tilbage`}</span></div>
      <div class="bar" style="height:8px;margin-top:4px;background:color-mix(in srgb,var(--bad) 15%,var(--surface-3))"><i style="width:${(1 - b.pct) * 100}%;background:var(--bad)"></i></div></div></div>`)}`;
}

/** Områderne på rejsekortet: lås, fremgang mod kravene, bosser og butiksvarer. */
export function areaTrack(game) {
  const list = game.areas?.list ?? [];
  if (!list.length) return '';
  const bossName = Object.fromEntries(BOSSES.map((b) => [b.id, b]));
  return html`<div class="area-track" role="list" aria-label="Områder">${list.map((a, i) => h`<div class="area-step ${a.unlocked ? 'open' : ''} ${game.areas.current?.area.id === a.area.id ? 'here' : ''}" role="listitem" style="--a:${a.area.color}">
      <span class="area-dot" aria-hidden="true">${a.unlocked ? a.area.icon : '🔒'}</span><span class="tiny">${a.area.name}</span>
      ${a.unlocked ? '' : h`<span class="area-prog" aria-label="${Math.round(a.progress * 100)} % af kravene"><i style="width:${Math.round(a.progress * 100)}%"></i></span>`}
    </div>${i < list.length - 1 ? h`<span class="area-line ${list[i + 1].unlocked ? 'open' : ''}" aria-hidden="true"></span>` : ''}`)}</div>
    <details class="area-details"><summary class="small">Områder, krav, bosser og varer</summary>
      <ul class="area-list">${list.map((a) => {
        const items = GEAR.filter((g) => g.unlock?.area === a.area.id);
        const bikes = BIKES.filter((b) => b.unlock?.area === a.area.id);
        return h`<li class="${a.unlocked ? '' : 'locked'}" style="--a:${a.area.color}"><b>${a.area.icon} ${a.area.name}</b> ${a.unlocked ? h`<span class="pill tiny">✓ Låst op</span>` : ''}
          <p class="tiny muted" style="margin:2px 0 6px">${a.area.text}</p>
          ${a.reqs.length && !a.unlocked ? h`<ul class="req-list">${a.reqs.map((r) => h`<li class="${r.done ? 'done' : ''}"><span>${r.done ? '✓' : '○'} ${r.label}</span><span class="num tiny">${fmtNumber(Math.min(r.have, r.need))}/${fmtNumber(r.need)}</span></li>`)}</ul>` : ''}
          <div class="tiny">Bosser: ${a.area.bosses.map((id) => `${bossName[id]?.icon ?? ''} ${bossName[id]?.name ?? id}`).join(' · ')}</div>
          ${items.length || bikes.length ? h`<div class="tiny">Varer: ${[...bikes.map((b) => `${b.icon} ${b.name}`), ...items.map((g) => g.name)].join(' · ')}</div>` : ''}
        </li>`;
      })}</ul>
      <p class="tiny muted">Ugens 3 bosser trækkes fra de områder, du havde låst op, da ugen startede. Kun træning efter startdatoen tæller mod kravene.</p>
    </details>`;
}

export function renderHome(game, { finaleSkipped = false } = {}) {
  const { journey, season, points } = game;
  const cls = game.class;
  const thisWeek = game.weekly.at(-1);
  const curStage = journey.stages.find((s) => s.status === 'current');
  const days = journey.daysToRace;
  const seasonOrder = SEASONS.slice().reverse();
  const weakest = cls.weakest ? SPORTS[cls.weakest] : null;
  const e = Math.round(game.energy.value);
  const lvl = game.energy.level;
  const load = game.load.current;
  const st = ACWR_STATUS[load.status] ?? ACWR_STATUS.unknown;
  const chapter = game.chapters.find((c) => c.current) ?? game.chapters.find((c) => c.unlocked);
  const showNewSeason = (game.finale.active && finaleSkipped) || game.finale.awaitingNewSeason || (game.raceDate && game.journey.daysToRace < 0 && !game.finale.active);

  return html`
  <section class="panel home-top">
    <div class="hero">
      <div class="avatar" aria-hidden="true" style="${game.settings.avatarColor ? `background:radial-gradient(circle at 30% 30%, ${game.settings.avatarColor}, var(--surface-2))` : ''}">${game.settings.avatar || cls.icon}</div>
      <div style="min-width:0;flex:1">
        <h1 style="margin:0">${game.settings.playerName || cls.name}</h1>
        <div class="level">Niveau <b>${points.level}</b> · ${fmtNumber(points.needed - points.current)} point til niveau ${points.level + 1}</div>
        ${raw(xpBar(game))}
      </div>
    </div>
    <div class="home-stats">
      <a href="#statistik" class="home-stat" title="Energi: ${lvl.label}${lvl.factor < 1 ? ` – point ×${fmtNumber(lvl.factor, 2)}` : ''}">
        <span class="k">Energi</span><b class="v">${e}</b><span class="mini-bar"><i style="width:${e}%"></i></span><span class="s">${lvl.label}</span></a>
      <a href="#statistik" class="home-stat" style="--st:${st.color}" title="${st.hint}">
        <span class="k">Skaderisiko</span><b class="v"><i class="st-dot"></i>${st.label}</b><span class="s">${load.ratio != null ? `Ratio ${fmtNumber(load.ratio, 2)}` : 'Mindst 3 ugers data'}</span></a>
      <div class="home-stat"><span class="k">Løbsdag</span><b class="v">${days != null && days >= 0 ? fmtNumber(days) : '–'}</b><span class="s">${days != null && days >= 0 ? 'dage tilbage' : days < 0 ? 'overstået' : 'ingen dato'}</span></div>
    </div>
  </section>

  ${game.finale.active && !finaleSkipped ? raw(renderFinale(game)) : ''}
  ${showNewSeason ? raw(renderNewSeason(game, { skipped: finaleSkipped })) : ''}

  <section class="mentor" aria-label="${MENTOR.name}">
    <span class="mentor-face" aria-hidden="true">${MENTOR.icon}</span>
    <div class="mentor-bubble"><b>${MENTOR.name}</b><p>${game.mentor[0]?.text ?? ''}</p></div>
  </section>

  ${game.rested?.state ? h`<section class="panel rested-banner"><span class="rested-icon" aria-hidden="true">🛌</span><div><b>${game.rested.state === 'ready' ? 'Du er udhvilet' : 'Udhvilet XP i gang'}</b>
    <div class="small muted">${game.rested.state === 'ready' ? `${game.rested.days} dage siden sidste tur – dine næste ture giver dobbelt XP (op til ${fmtNumber(game.rested.pool)} ekstra XP).` : `Dine næste ture giver stadig dobbelt XP – ${fmtNumber(game.rested.pool)} ekstra XP tilbage.`} Kun XP, ikke guld.</div></div></section>` : ''}

  ${game.chests.unopened.length ? h`<a class="panel panel-link chest-banner" href="#kister"><span class="chest-icon pop" aria-hidden="true">🎁</span><span><b>Du har ${game.chests.unopened.length} ${game.chests.unopened.length === 1 ? 'uåbnet kiste' : 'uåbnede kister'}</b><br><span class="small muted">Tryk for at åbne</span></span></a>` : ''}

  <section class="panel">
    <div class="panel-head"><h2>Denne uge</h2><a href="#eventyr">Til kampen →</a></div>
    <div class="stat-tiles">
      <div class="tile"><div class="v">${fmtNumber(thisWeek?.points ?? 0)}</div><div class="k">point</div></div>
      <div class="tile"><div class="v">${fmtNumber((thisWeek?.duration ?? 0) / 3600, 1)} t</div><div class="k">træning</div></div>
      <div class="tile"><div class="v">${thisWeek?.count ?? 0}</div><div class="k">ture</div></div>
    </div>
    <h3 class="home-sub">Ugens boss</h3>
    ${homeBoss(game) || h`<p class="small muted">Ingen boss i denne uge endnu.</p>`}
  </section>

  ${raw(renderContracts(game))}

  <section class="panel">
    <div class="panel-head"><h2>Rejsen mod ${game.race.name}</h2>${curStage ? h`<span class="muted small">${curStage.name}</span>` : ''}</div>
    <p class="small muted" style="margin-top:-2px">Løbsdag: <b style="color:var(--text)">${fmtDate(game.raceDate, true)}</b></p>
    ${game.town ? h`<a class="home-town" href="#byen" aria-label="Træningsbyen – tryk for at se hele byen">${raw(townSvg(game.town, { districts: [game.town.current], small: true, interactive: false }))}<span class="tiny muted">Din træningsby · ${game.town.current.buildings.reduce((s, b) => s + b.level, 0)} af ${game.town.current.buildings.length * 5} byggetrin</span></a>` : ''}
    ${raw(areaTrack(game))}
    ${raw(journeyMap(journey, cls.icon))}
    <div class="legend map-legend">${seasonOrder.map((s) => h`<span><i style="background:${SEASON_COLOR[s.id]}"></i>${s.name}</span>`)}<span>★ = 600+ point i ugen</span></div>
    ${chapter ? h`<details class="home-chapter"><summary><b>${chapter.title}</b> <span class="tiny muted">${game.chapters.filter((c) => c.unlocked).length}/${game.chapters.length} kapitler</span></summary>
      <p class="small chapter-text">${chapter.text}</p>
      <ul class="chapter-list">${game.chapters.filter((c) => c.id !== chapter.id).map((c) => h`<li class="${c.unlocked ? '' : 'locked'}"><b>${c.unlocked ? '' : '🔒 '}${c.title}</b>${c.unlocked ? h`<p class="small muted">${c.text}</p>` : h`<p class="tiny muted">${c.area ? 'Låses op sammen med området.' : 'Låses op, når sæsonen starter.'}</p>`}</li>`)}</ul>
    </details>` : ''}
  </section>

  <section class="panel home-status">
    <div class="status-row"><span class="status-ic" aria-hidden="true">${cls.icon}</span><div><b>${cls.name}</b><div class="small muted">${weakest ? `Svageste disciplin: ${weakest.name.toLowerCase()} giver +25 %` : cls.text}</div></div></div>
    <div class="status-row"><span class="status-ic" aria-hidden="true">${season.icon}</span><div><b>Sæson: ${season.name}</b><div class="small muted">${season.afterRace ? 'Løbet er overstået – vælg et nyt mål. ' : ''}Bonus: ${season.bonus.label} +${Math.round(season.bonus.pct * 100)} %</div></div></div>
    ${game.cards.length ? '' : raw(emptyState('🃏', 'Ingen træning endnu', 'Importér dine træninger fra Garmin, eller prøv med eksempeldata.', '<a class="btn btn-primary" href="#indstillinger">Importér træning</a>'))}
  </section>`;
}
