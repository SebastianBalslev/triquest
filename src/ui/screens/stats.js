import { openCardDetail } from '../activityDetail.js';
import { html, h, raw } from '../dom.js';
import { stackedBars, lineChart, attachTooltip, lineYs } from '../charts.js';
import { emptyState, streamNotice, loadIndicator, needsStreams } from '../components.js';
import { LOAD, ACWR_STATUS } from '../../config/load.js';
import { fmtDate } from '../../util/date.js';
import { renderCalendar, bindCalendar } from './calendar.js';
import { renderAerobic, bindAerobic } from './aerobic.js';
import { fmtRecord } from '../../util/format.js';
import { openModal } from '../dom.js';
import { cardDetail } from '../components.js';

const recView = { sport: 'run' };

function recordsSection(game) {
  const rows = game.records.board.filter((r) => r.def.sport === recView.sport);
  const any = game.records.board.some((r) => r.entry);
  return html`<section class="panel" id="rekorder">
    <div class="panel-head"><h2>🏆 Personlige rekorder</h2></div>
    <div class="chips" role="group" aria-label="Sportsgren">${['run', 'swim', 'bike'].map((sp) => h`<button class="chip" data-rec-sport="${sp}" aria-pressed="${recView.sport === sp}">${SPORTS[sp].icon} ${SPORTS[sp].short}</button>`)}</div>
    ${any ? h`<table class="record-table"><tbody>${rows.map(({ def, entry }) => entry
      ? h`<tr data-card="${entry.activityId}" tabindex="0"><td>${def.label}</td><td class="v">${entry.precise ? '' : '≈ '}${fmtRecord(entry)}</td><td class="d">${fmtDate(entry.start)} ›</td></tr>`
      : h`<tr><td>${def.label}</td><td class="v muted">–</td><td class="d">ingen endnu</td></tr>`)}</tbody></table>
      <p class="tiny muted" style="margin:8px 0 0">Findes automatisk som det hurtigste stykke i dine dataserier (glidende vindue). ≈ = groft skøn ud fra hele turens tid, fordi turen ikke har en dataserie. Tryk på en rekord for at se turen.</p>`
      : raw(needsStreams('Rekorder findes som det hurtigste stykke i dine dataserier.'))}
  </section>`;
}
import { SPORTS } from '../../config/distances.js';
import { fmtNumber, fmtDistance } from '../../util/format.js';
import { isoWeek, fmtShortDate } from '../../util/date.js';

const SERIES = ['swim', 'bike', 'run', 'other'].map((k) => ({ key: k, name: SPORTS[k].name, color: SPORTS[k].color }));
const wk = (t) => `U${isoWeek(t).week}`;

export function renderStats(game) {
  if (!game.activities.length) return emptyState('📊', 'Ingen statistik endnu', 'Importér træning for at se dine uger.', '<a class="btn btn-primary" href="#indstillinger">Importér træning</a>');
  const weeks = game.weekly.slice(-12);
  const last4 = game.weekly.slice(-5, -1).length ? game.weekly.slice(-5, -1) : game.weekly.slice(-4);
  const avgHours = last4.reduce((s, w) => s + w.duration, 0) / last4.length / 3600;
  const avgPoints = last4.reduce((s, w) => s + w.points, 0) / last4.length;
  const totals = Object.fromEntries(SERIES.map((s) => [s.key, game.activities.filter((a) => a.sport === s.key).reduce((acc, a) => ({ d: acc.d + a.distance, t: acc.t + a.duration, n: acc.n + 1 }), { d: 0, t: 0, n: 0 })]));
  const shares = game.class.shares;
  const zoneMin = [1, 2, 3, 4, 5].map((z) => game.activities.filter((a) => a.zone === z && a.start > game.now - 28 * 86400000).reduce((s, a) => s + a.duration / 60, 0));
  const zoneTotal = zoneMin.reduce((a, b) => a + b, 0) || 1;

  return html`
    <h1>Statistik</h1>
    ${raw(streamNotice(game.activities))}
    <section class="panel" id="skaderisiko">
      <div class="panel-head"><h2>Skaderisiko</h2><span class="muted small">akut/kronisk-ratio</span></div>
      ${raw(loadIndicator(game.load, { title: false }))}
      <div class="row small muted" style="margin:10px 0 6px;gap:14px">
        <span>Sidste 7 dage: <b style="color:var(--text)">${fmtNumber(game.load.current.acute)}</b> TRIMP</span>
        <span>Gns. uge (28 dage): <b style="color:var(--text)">${fmtNumber(game.load.current.chronicWeekly)}</b> TRIMP</span>
      </div>
      ${raw(lineChart({ id: 'acwr-chart', points: acwrPoints(game), fmt: (v) => fmtNumber(v, 1), labelFmt: (v) => fmtNumber(v, 2), band: { from: LOAD.acwr.greenMin, to: LOAD.acwr.greenMax }, minMax: 1.6, color: 'var(--text-2)', fill: false }))}
      <div class="legend" style="margin-top:6px"><span><i style="background:color-mix(in srgb,var(--good) 40%,transparent)"></i>Grøn zone ${fmtNumber(LOAD.acwr.greenMin, 1)}–${fmtNumber(LOAD.acwr.greenMax, 1)}</span><span>Gul ${fmtNumber(LOAD.acwr.greenMax, 1)}–${fmtNumber(LOAD.acwr.yellowMax, 1)} eller under ${fmtNumber(LOAD.acwr.greenMin, 1)}</span><span>Rød over ${fmtNumber(LOAD.acwr.yellowMax, 1)}</span></div>
      <details><summary>Hvordan regnes det?</summary>
        <p class="small muted">Belastningen for hver træning er TRIMP (Banister): minutter vægtet efter, hvor højt pulsen ligger mellem hvilepuls (${game.load.restHr}) og maks-puls (${game.maxHr}). Har turen en dataserie, bruges pulsen sekund for sekund; ellers gennemsnitspulsen; uden puls varigheden × en faktor for sportsgrenen. Ratioen er belastningen de sidste 7 dage delt med den gennemsnitlige ugentlige belastning de sidste 28 dage.</p>
      </details>
    </section>

    <section class="panel"><div class="stat-tiles">
      <div class="tile"><div class="v">${fmtNumber(avgHours, 1)} t</div><div class="k">gns. pr. uge (4 uger)</div></div>
      <div class="tile"><div class="v">${fmtNumber(avgPoints)}</div><div class="k">gns. point pr. uge</div></div>
      <div class="tile"><div class="v">${game.activities.length}</div><div class="k">aktiviteter i alt</div></div>
    </div></section>

    ${raw(renderCalendar(game))}

    ${raw(recordsSection(game))}

    ${raw(renderAerobic(game))}

    <section class="panel">
      <div class="panel-head"><h2>Timer pr. uge</h2><span class="muted small">sidste ${weeks.length} uger</span></div>
      <div class="legend" style="margin-bottom:8px">${SERIES.map((s) => h`<span><i style="background:${s.color}"></i>${s.name}</span>`)}</div>
      ${raw(stackedBars({ id: 'hours-chart', rows: weeks.map((w) => ({ label: wk(w.weekStart), values: Object.fromEntries(SERIES.map((s) => [s.key, w.sports[s.key].duration / 3600])) })), series: SERIES, fmt: (v) => `${fmtNumber(v, v % 1 ? 1 : 0)} t` }))}
      <details><summary>Vis som tabel</summary>
        <table class="data"><thead><tr><th>Uge</th>${SERIES.map((s) => h`<th>${s.name}</th>`)}<th>I alt</th></tr></thead>
        <tbody>${weeks.map((w) => h`<tr><td>${wk(w.weekStart)} (${fmtShortDate(w.weekStart)})</td>${SERIES.map((s) => h`<td>${fmtNumber(w.sports[s.key].duration / 3600, 1)}</td>`)}<td>${fmtNumber(w.duration / 3600, 1)}</td></tr>`)}</tbody></table>
      </details>
    </section>

    <section class="panel">
      <div class="panel-head"><h2>Point pr. uge</h2></div>
      ${raw(lineChart({ id: 'points-chart', points: weeks.map((w) => ({ label: wk(w.weekStart), value: w.points })), fmt: (v) => fmtNumber(v) }))}
      <details><summary>Vis som tabel</summary>
        <table class="data"><thead><tr><th>Uge</th><th>Point</th><th>Aktiviteter</th></tr></thead>
        <tbody>${weeks.map((w) => h`<tr><td>${wk(w.weekStart)}</td><td>${fmtNumber(w.points)}</td><td>${w.count}</td></tr>`)}</tbody></table>
      </details>
    </section>

    <section class="panel">
      <div class="panel-head"><h2>Fordeling af tid</h2><span class="muted small">sidste 4 uger · afgør din klasse</span></div>
      ${['swim', 'bike', 'run'].map((k) => h`<div class="share-row"><span>${SPORTS[k].icon} ${SPORTS[k].short}</span>
        <div class="bar"><i style="width:${shares[k] * 100}%;background:${SPORTS[k].color}"></i></div><span class="num" style="text-align:right">${fmtNumber(shares[k] * 100)} %</span></div>`)}
    </section>

    <section class="panel">
      <div class="panel-head"><h2>Pulszoner</h2><span class="muted small">sidste 4 uger · maks-puls ${game.maxHr}</span></div>
      ${zoneMin.map((m, i) => h`<div class="share-row"><span>Zone ${i + 1}</span>
        <div class="bar"><i style="width:${(m / zoneTotal) * 100}%;background:var(--text-2)"></i></div><span class="num" style="text-align:right">${fmtNumber(m / 60, 1)} t</span></div>`)}
    </section>

    <section class="panel">
      <h2>Alt i alt</h2>
      <table class="data"><thead><tr><th>Sport</th><th>Antal</th><th>Timer</th><th>Distance</th></tr></thead>
      <tbody>${SERIES.map((s) => h`<tr><td>${SPORTS[s.key].icon} ${s.name}</td><td>${totals[s.key].n}</td><td>${fmtNumber(totals[s.key].t / 3600, 1)}</td><td>${totals[s.key].d ? fmtDistance(totals[s.key].d, s.key === 'swim' ? 'bike' : s.key) : '–'}</td></tr>`)}</tbody></table>
    </section>`;
}

function acwrPoints(game) {
  return game.load.series.filter((_, i, arr) => (arr.length - 1 - i) % 3 === 0).map((d) => ({ label: fmtShortDate(d.t), value: d.ratio, t: d.t, d }));
}

export function bindStats(root, game, rerender) {
  bindCalendar(root, game, rerender);
  bindAerobic(root, game, rerender);
  root.querySelectorAll('[data-rec-sport]').forEach((b) => b.addEventListener('click', () => { recView.sport = b.dataset.recSport; rerender(); }));
  root.querySelectorAll('.record-table tr[data-card]').forEach((el) => {
    const open = () => { const card = game.cards.find((c) => c.id === el.dataset.card); if (card) openCardDetail(card, game); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
  });
  const ac = root.querySelector('#acwr-chart')?.parentElement;
  if (ac) {
    const pts = acwrPoints(game);
    attachTooltip(ac, (i) => {
      const p = pts[i];
      const st = ACWR_STATUS[p.d.status];
      return `<b>${fmtDate(p.t)}</b><div class="t-row"><span>Ratio</span><b>${p.value == null ? '–' : fmtNumber(p.value, 2)} ${st.icon}</b></div><div class="t-row"><span>7 dage</span><span>${fmtNumber(p.d.acute)}</span></div><div class="t-row"><span>Gns. uge</span><span>${fmtNumber(p.d.chronicWeekly)}</span></div>`;
    }, { line: true, points: lineYs(pts, { band: { to: LOAD.acwr.greenMax }, minMax: 1.6 }) });
  }
  const weeks = game.weekly.slice(-12);
  const hours = root.querySelector('#hours-chart')?.parentElement;
  if (hours) {
    attachTooltip(hours, (i) => {
      const w = weeks[i];
      return `<b>${wk(w.weekStart)} · ${fmtShortDate(w.weekStart)}</b>` + SERIES.map((s) => `<div class="t-row"><span><i style="background:${s.color}"></i>${s.name}</span><span>${fmtNumber(w.sports[s.key].duration / 3600, 1)} t</span></div>`).join('')
        + `<div class="t-row"><b>I alt</b><b>${fmtNumber(w.duration / 3600, 1)} t</b></div>`;
    });
  }
  const pts = root.querySelector('#points-chart')?.parentElement;
  if (pts) {
    const points = weeks.map((w) => ({ value: w.points }));
    attachTooltip(pts, (i) => `<b>${wk(weeks[i].weekStart)} · ${fmtShortDate(weeks[i].weekStart)}</b><div class="t-row"><span>Point</span><b>${fmtNumber(weeks[i].points)}</b></div><div class="t-row"><span>Aktiviteter</span><span>${weeks[i].count}</span></div>`, { line: true, points: lineYs(points) });
  }
}
