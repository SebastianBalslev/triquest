// Aerob udvikling (del af statistiksiden).
import { html, h, raw } from '../dom.js';
import { lineChart, attachTooltip, lineYs } from '../charts.js';
import { needsStreams } from '../components.js';
import { DRIFT_STATUS, AEROBIC } from '../../config/aerobic.js';
import { fmtNumber, fmtClock } from '../../util/format.js';
import { fmtShortDate, fmtDate, isoWeek } from '../../util/date.js';

const view = { sport: 'run' };
const wk = (t) => `U${isoWeek(t).week}`;

/** Diagrammer på denne side: id → { points, fmt, tip } – bruges også af bind() til tooltips. */
function charts(game) {
  const ae = game.aerobic;
  const pts = (series, key = 'value') => series.map((w) => ({ label: wk(w.weekStart), value: w[key], t: w.weekStart, n: w.n }));
  const pace = (v) => `${fmtClock(v)}`;
  const c = {};
  if (view.sport === 'run') {
    c['ae-z2'] = { title: `Tempo i zone 2 (${ae.zone2.lo}–${ae.zone2.hi - 1} slag/min)`, sub: 'min/km · lavere er bedre', points: pts(ae.run.zone2Pace, 'pace'), fmt: pace, unit: '/km' };
    c['ae-ef'] = { title: 'Aerob effektivitet', sub: 'meter pr. minut pr. pulsslag · højere er bedre', points: pts(ae.run.ef), fmt: (v) => fmtNumber(v, 2) };
  } else if (view.sport === 'bike') {
    c['ae-spd'] = { title: 'Gennemsnitsfart (udendørs)', sub: 'km/t', points: pts(ae.bike.speed), fmt: (v) => fmtNumber(v, 1) };
    if (ae.bike.power.some((w) => w.value)) c['ae-pwr'] = { title: 'Gennemsnitlig watt', sub: 'ture med wattmåler', points: pts(ae.bike.power), fmt: (v) => `${fmtNumber(v)}` };
    c['ae-bef'] = { title: 'Aerob effektivitet', sub: ae.bike.usesPower ? 'watt pr. pulsslag · højere er bedre' : 'meter pr. minut pr. pulsslag · højere er bedre', points: pts(ae.bike.ef), fmt: (v) => fmtNumber(v, 2) };
  } else {
    c['ae-swim'] = { title: 'Tempo pr. 100 m', sub: 'min/100 m · lavere er bedre', points: pts(ae.swim.pace100), fmt: pace, unit: '/100 m' };
  }
  return c;
}

function driftPanel(game) {
  const list = game.aerobic.drift.list.filter((d) => view.sport === 'swim' ? false : d.sport === view.sport);
  if (view.sport === 'swim') return '';
  if (!list.length) return needsStreams('Pulsdrift måles på ture over 60 min med puls og fart (eller watt) sekund for sekund.');
  const latest = list.at(-1);
  const st = DRIFT_STATUS[latest.status];
  const recent = list.slice(-10);
  const max = Math.max(...recent.map((d) => d.drift), AEROBIC.drift.ok + 2);
  return html`<div class="drift">
    <h3>Pulsdrift <span class="muted small">(ture over 60 min)</span></h3>
    <div class="drift-top">
      <div><div class="big-ratio">${fmtNumber(latest.drift, 1)} %</div><div class="tiny muted">seneste: ${latest.name ?? ''} · ${fmtDate(latest.start)}</div></div>
      <span class="load-pill" style="--st:${st.color}"><span aria-hidden="true">${st.icon}</span> ${st.label}</span>
    </div>
    <p class="small" style="margin:6px 0 10px">${st.text}</p>
    <div class="drift-bars" role="img" aria-label="Pulsdrift for de seneste ${recent.length} lange ture">
      ${recent.map((d) => h`<div class="drift-bar" title="${fmtDate(d.start)}: ${fmtNumber(d.drift, 1)} %"><i style="height:${Math.max(4, (Math.max(0, d.drift) / max) * 100)}%;background:${DRIFT_STATUS[d.status].color}"></i><span>${new Date(d.start).getDate()}/${new Date(d.start).getMonth() + 1}</span></div>`)}
      <div class="drift-line" style="bottom:calc(18px + (100% - 18px) * ${AEROBIC.drift.good / max})"><span>${AEROBIC.drift.good} %</span></div>
    </div>
    <p class="tiny muted" style="margin:6px 0 0">Forholdet mellem fart (eller watt) og puls i første og anden halvdel af turen. Under ${AEROBIC.drift.good} % betyder god grundform.</p>
  </div>`;
}

export function renderAerobic(game) {
  const c = charts(game);
  const hasAny = Object.values(c).some((x) => x.points.some((p) => p.value != null));
  return html`<section class="panel" id="aerob">
    <div class="panel-head"><h2>Aerob udvikling</h2><span class="muted small">sidste ${AEROBIC.weeks} uger</span></div>
    <div class="chips" role="group" aria-label="Sportsgren">${[['run', '🏃 Løb'], ['bike', '🚴 Cykel'], ['swim', '🏊 Svøm']].map(([id, l]) => h`<button class="chip" data-ae-sport="${id}" aria-pressed="${view.sport === id}">${l}</button>`)}</div>
    ${hasAny ? Object.entries(c).map(([id, ch]) => h`<div class="ae-chart">
      <h3>${ch.title}</h3><p class="tiny muted" style="margin:-4px 0 4px">${ch.sub}</p>
      ${raw(lineChart({ id, points: ch.points, fmt: ch.fmt, auto: true, fill: false, color: 'var(--accent)' }))}
    </div>`) : raw(needsStreams('Kurverne bygger på puls og fart fra dine træninger.'))}
    ${view.sport === 'run' && !game.aerobic.run.hasZone2Data ? raw(needsStreams('Tempo i zone 2 kræver puls og fart sekund for sekund (eller ture, hvor gennemsnitspulsen ligger i zone 2).')) : ''}
    ${raw(driftPanel(game))}
  </section>`;
}

export function bindAerobic(root, game, rerender) {
  root.querySelectorAll('[data-ae-sport]').forEach((b) => b.addEventListener('click', () => { view.sport = b.dataset.aeSport; rerender(); }));
  for (const [id, ch] of Object.entries(charts(game))) {
    const el = root.querySelector(`#${id}`)?.parentElement;
    if (!el) continue;
    attachTooltip(el, (i) => {
      const p = ch.points[i];
      return `<b>${p.label} · ${fmtShortDate(p.t)}</b><div class="t-row"><span>${ch.title.split(' (')[0]}</span><b>${p.value == null ? '–' : ch.fmt(p.value) + (ch.unit ?? '')}</b></div><div class="t-row"><span>Ture</span><span>${p.n}</span></div>`;
    }, { line: true, points: lineYs(ch.points, { auto: true }) });
  }
}
