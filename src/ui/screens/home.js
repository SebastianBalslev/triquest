import { html, h, raw } from '../dom.js';
import { activityCard, energyWidget, emptyState, loadIndicator } from '../components.js';
import { renderContracts } from './contracts.js';
import { MENTOR } from '../../config/story.js';
import { renderFinale, renderNewSeason } from './finale.js';
import { SEASONS } from '../../config/seasons.js';
import { SPORTS } from '../../config/distances.js';
import { fmtDate, fmtShortDate } from '../../util/date.js';
import { fmtNumber } from '../../util/format.js';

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

function chapterCard(game) {
  const cur = game.chapters.find((c) => c.current) ?? game.chapters.find((c) => c.unlocked);
  if (!cur) return '';
  return html`<section class="panel chapter">
    <div class="panel-head"><h2>📖 ${cur.title}</h2><span class="muted small">${game.chapters.filter((c) => c.unlocked).length}/${game.chapters.length} kapitler</span></div>
    <p class="small chapter-text">${cur.text}</p>
    <details><summary>Alle kapitler</summary>
      <ul class="chapter-list">${game.chapters.map((c) => h`<li class="${c.unlocked ? '' : 'locked'}"><b>${c.unlocked ? '📖' : '🔒'} ${c.title}</b>${c.unlocked ? h`<p class="small muted">${c.text}</p>` : h`<p class="tiny muted">Låses op, når sæsonen starter.</p>`}</li>`)}</ul>
    </details>
  </section>`;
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

export function renderHome(game, { finaleSkipped = false } = {}) {
  const { journey, season, points } = game;
  const cls = game.class;
  const thisWeek = game.weekly.at(-1);
  const latest = [...game.cards].reverse().slice(0, 3);
  const curStage = journey.stages.find((s) => s.status === 'current');
  const days = journey.daysToRace;
  const seasonOrder = SEASONS.slice().reverse();
  const weakest = cls.weakest ? SPORTS[cls.weakest] : null;

  return html`
  <section class="panel">
    <div class="hero">
      <div class="avatar" aria-hidden="true">${cls.icon}</div>
      <div>
        <div class="level">Niveau <b>${points.level}</b> · ${fmtNumber(points.total)} point i alt</div>
        <h1 style="margin:2px 0">${game.settings.playerName || cls.name}</h1>
        <div class="bar xpbar" role="meter" aria-label="Fremgang mod næste niveau" aria-valuenow="${Math.round((points.current / points.needed) * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(points.current / points.needed) * 100}%"></i></div>
        <div class="tiny muted" style="margin-top:3px">${fmtNumber(points.needed - points.current)} point til niveau ${points.level + 1}</div>
      </div>
    </div>
  </section>

  ${game.finale.active && !finaleSkipped ? raw(renderFinale(game)) : ''}
  ${(game.finale.active && finaleSkipped) || game.finale.awaitingNewSeason || (game.raceDate && game.journey.daysToRace < 0 && !game.finale.active) ? raw(renderNewSeason(game, { skipped: finaleSkipped })) : ''}

  <section class="mentor" aria-label="${MENTOR.name}">
    <span class="mentor-face" aria-hidden="true">${MENTOR.icon}</span>
    <div class="mentor-bubble"><b>${MENTOR.name}</b>${game.mentor.slice(0, 2).map((m) => h`<p>${m.text}</p>`)}</div>
  </section>

  ${raw(chapterCard(game))}

  ${game.chests.unopened.length ? h`<a class="panel panel-link chest-banner" href="#kister"><span class="chest-icon pop" aria-hidden="true">🎁</span><span><b>Du har ${game.chests.unopened.length} ${game.chests.unopened.length === 1 ? 'uåbnet kiste' : 'uåbnede kister'}</b><br><span class="small muted">Tryk for at åbne</span></span></a>` : ''}

  ${raw(renderContracts(game))}

  <section class="panel">
    <div class="panel-head"><h2>🗺️ Rejsen mod ${game.race.name}</h2><span class="muted small">${days != null && days >= 0 ? `${days} dage tilbage` : days < 0 ? 'Løbet er overstået' : ''}</span></div>
    <p class="small muted">Løbsdag: <b style="color:var(--text)">${fmtDate(game.raceDate, true)}</b>${curStage ? h` · Du er på etapen <b style="color:var(--text)">${curStage.name}</b>` : ''}</p>
    ${raw(journeyMap(journey, cls.icon))}
    <div class="legend map-legend">${seasonOrder.map((s) => h`<span><i style="background:${SEASON_COLOR[s.id]}"></i>${s.name}</span>`)}<span>★ = 600+ point i ugen</span></div>
  </section>

  <section class="panel">${raw(energyWidget(game))}</section>

  <a class="panel panel-link" href="#statistik">${raw(loadIndicator(game.load, { compact: true }))}</a>

  <section class="status-cards">
    <div class="status-card">
      <div class="big" aria-hidden="true">${cls.icon}</div>
      <h3>${cls.name}</h3>
      <p>${cls.text}</p>
      ${weakest ? h`<p style="margin-top:6px;color:#fde68a">+25 % på ${weakest.name.toLowerCase()} ${weakest.icon} (din svageste disciplin)</p>` : ''}
    </div>
    <div class="status-card">
      <div class="big" aria-hidden="true">${season.icon}</div>
      <h3>Sæson: ${season.name}</h3>
      <p>${season.afterRace ? 'Løbet er overstået – vælg et nyt mål under Mere. ' : ''}${season.text}</p>
      <p style="margin-top:6px;color:#fde68a">Bonus: ${season.bonus.label} +${Math.round(season.bonus.pct * 100)} %</p>
    </div>
  </section>

  <section class="panel" style="margin-top:14px">
    <div class="panel-head"><h2>Denne uge</h2><a href="#statistik">Statistik →</a></div>
    <div class="stat-tiles">
      <div class="tile"><div class="v">${fmtNumber(thisWeek?.points ?? 0)}</div><div class="k">point</div></div>
      <div class="tile"><div class="v">${fmtNumber((thisWeek?.duration ?? 0) / 3600, 1)} t</div><div class="k">træning</div></div>
      <div class="tile"><div class="v">${game.bosses.current.filter((b) => b.counts && b.defeated).length}/${Math.max(1, game.bosses.current.filter((b) => b.counts).length)}</div><div class="k">bosser fældet</div></div>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>🐉 Ugens boss</h2><a href="#eventyr">Til kampen →</a></div>
    ${homeBoss(game)}
  </section>

  <section>
    <div class="panel-head"><h2>Seneste kort</h2><a href="#kort">Se alle ${game.cards.length} →</a></div>
    ${latest.length ? h`<div class="card-grid">${latest.map((c) => raw(activityCard(c)))}</div>`
      : raw(emptyState('🃏', 'Ingen kort endnu', 'Importér dine træninger fra Garmin, eller prøv med eksempeldata.', '<a class="btn btn-primary" href="#indstillinger">Importér træning</a>'))}
  </section>`;
}

export function renderOnboarding(settings, { onSubmit, onSample }) {
  const today = new Date();
  const def = new Date(today.getFullYear(), today.getMonth() + 6, today.getDate());
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return html`<div class="onboard">
    <div class="onboard-hero"><div class="big" aria-hidden="true">⚔️</div><h1>Velkommen til TriQuest</h1>
      <p class="muted">Din træning er dit eventyr. Hver svømmetur, cykeltur og løbetur bliver til point, kort, sejre over bosser og badges – på vej mod løbsdagen.</p></div>
    <form class="panel" id="setup-form">
      <div class="field"><span class="label">Hvilken distance træner du mod?</span>
        <div class="choice-grid" role="group" aria-label="Måldistance">
          ${[['sprint', 'Sprint', '750 m · 20 km · 5 km'], ['olympic', 'Olympisk', '1,5 km · 40 km · 10 km'], ['half', '70.3', '1,9 km · 90 km · 21,1 km'], ['full', 'Ironman', '3,8 km · 180 km · 42,2 km']]
            .map(([id, name, d]) => h`<button type="button" class="choice" data-distance="${id}" aria-pressed="${settings.raceDistance === id}"><b>${name}</b><small>${d}</small></button>`)}
        </div></div>
      <div class="field"><label for="race-date">Løbsdato</label><input id="race-date" type="date" required min="${iso(today)}" value="${iso(def)}"></div>
      <div class="field"><label for="max-hr">Maks-puls (valgfri)</label><input id="max-hr" type="number" inputmode="numeric" min="120" max="230" placeholder="fx 188">
        <span class="hint">Bruges til pulszonerne. Lad feltet stå tomt, så bruger vi den højeste puls i dine data.</span></div>
      <div class="field"><label for="player-name">Dit heltenavn (valgfrit)</label><input id="player-name" type="text" maxlength="30" placeholder="fx Jernhesten"></div>
      <button class="btn btn-primary btn-block" type="submit">Start rejsen</button>
    </form>
    <div class="panel"><h2>Bare nysgerrig?</h2><p class="muted small">Prøv appen med 10 ugers realistisk eksempeltræning for en 70.3-atlet. Du kan fjerne eksempeldata igen under Mere.</p>
      <button class="btn btn-block" id="sample-btn" type="button">🎲 Prøv med eksempeldata</button></div>
    <p class="small muted" style="text-align:center">Når du har valgt dit mål, kan du forbinde Garmin Connect eller Strava under <b>Mere</b>, så hentes din træning automatisk.</p>
  </div>`;
}

export function bindOnboarding(root, { onSubmit, onSample }) {
  let distance = 'olympic';
  root.querySelectorAll('[data-distance]').forEach((b) => b.addEventListener('click', () => {
    distance = b.dataset.distance;
    root.querySelectorAll('[data-distance]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  root.querySelector(`[data-distance="${distance}"]`)?.setAttribute('aria-pressed', 'true');
  root.querySelector('#setup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const [y, m, d] = root.querySelector('#race-date').value.split('-').map(Number);
    const maxHr = Number(root.querySelector('#max-hr').value) || null;
    onSubmit({ raceDistance: distance, raceDate: new Date(y, m - 1, d, 8).getTime(), maxHr, playerName: root.querySelector('#player-name').value.trim() });
  });
  root.querySelector('#sample-btn').addEventListener('click', onSample);
}

