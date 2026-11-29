// Udvidet detaljevisning for en aktivitet: nøgletal, tid i zoner, kurver, mellemtider, rute og bedste præstationer.
import { html, h, raw, openModal } from './dom.js';
import { db } from '../data/db.js';
import { cardDetail, needsStreams } from './components.js';
import { lineChart, attachTooltip, lineYs } from './charts.js';
import { splits, zoneTime, normalizedPower, chartSeries, routePath, SPLIT_METERS } from '../game/activityDetail.js';
import { hrZoneTable } from '../game/trials.js';
import { fmtNumber, fmtClock, fmtDuration, fmtDistance } from '../util/format.js';


const ZONE_COLORS = ['#64748b', '#22c55e', '#facc15', '#f97316', '#ef4444'];
const view = { chart: 'hr' };

/** Tempo eller fart som tekst ud fra m/s. */
function paceText(sport, speed) {
  if (!speed || speed <= 0) return '–';
  if (sport === 'bike') return `${fmtNumber(speed * 3.6, 1)} km/t`;
  if (sport === 'swim') return `${fmtClock(100 / speed)} /100 m`;
  return `${fmtClock(1000 / speed)} /km`;
}

function keyStats(a, stream, game) {
  const s = a.summary;
  const speed = s?.avgSpeed ?? (a.duration ? a.distance / a.duration : null);
  const np = normalizedPower(stream);
  const cad = stream?.cad ? Math.round(stream.cad.filter((v) => v).reduce((x, v, _, arr) => x + v / arr.length, 0)) : null;
  const temp = stream?.temp ? stream.temp.filter((v) => v != null) : [];
  const cells = [
    ['Varighed', fmtDuration(a.duration)],
    ['Distance', a.distance ? fmtDistance(a.distance, a.sport) : '–'],
    [a.sport === 'bike' ? 'Gns. fart' : 'Gns. tempo', paceText(a.sport, speed)],
    ['Gns. puls', a.avgHr ? `${a.avgHr} bpm` : '–'],
    ['Maks puls', a.maxHr ? `${a.maxHr} bpm` : '–'],
    ['Belastning', `${fmtNumber(a.trimp)} TRIMP`],
  ];
  if (s?.avgPower) cells.push(['Gns. watt', `${s.avgPower} W`]);
  if (np) cells.push(['Normaliseret watt', `${np} W`]);
  if (cad) cells.push(['Kadence', `${cad} ${a.sport === 'run' ? 'spm' : 'rpm'}`]);
  if (a.ascent) cells.push(['Højdemeter', `${fmtNumber(a.ascent)} m`]);
  if (temp.length) cells.push(['Temperatur', `${fmtNumber(temp.reduce((x, v) => x + v, 0) / temp.length, 1)} °C`]);
  else if (a.waterTemp != null) cells.push(['Vandtemperatur', `${fmtNumber(a.waterTemp, 1)} °C`]);
  if (s?.drift != null) cells.push(['Pulsdrift', `${fmtNumber(s.drift, 1)} %`]);
  if (s?.ef) cells.push(['Aerob effektivitet', fmtNumber(s.hasPower ? s.ef : s.ef * 60, 2)]);
  if (a.zone) cells.push(['Zone', `Z${a.zone}`]);
  return h`<div class="detail-grid">${cells.map(([k, v]) => h`<div class="tile"><div class="k">${k}</div><div class="v small-v">${v}</div></div>`)}</div>`;
}

function zones(a, game) {
  if (!a.summary?.hrHist) return '';
  const zt = zoneTime(a.summary.hrHist, hrZoneTable({ maxHr: game.maxHr, lthr: a.lthr }));
  const total = zt.reduce((s, z) => s + z.sec, 0) || 1;
  return h`<h3>Tid i pulszoner</h3>
    <div class="zone-bar" role="img" aria-label="Tid i pulszoner">${zt.map((z, i) => (z.sec ? h`<i style="flex:${z.sec};background:${ZONE_COLORS[i]}" title="Z${z.zone}: ${fmtDuration(z.sec)}"></i>` : ''))}</div>
    <table class="data zone-table"><tbody>${zt.map((z, i) => h`<tr><td><i class="zdot" style="background:${ZONE_COLORS[i]}"></i>Z${z.zone} <span class="tiny muted">${z.from}–${z.to ?? ''}</span></td><td>${fmtDuration(z.sec)}</td><td>${fmtNumber((z.sec / total) * 100)} %</td></tr>`)}</tbody></table>`;
}

/** Hvilke kurver kan vises for turen? */
function chartDefs(a, stream) {
  const defs = [];
  if (stream.hr) defs.push({ id: 'hr', label: 'Puls', fmt: (v) => fmtNumber(v), unit: ' bpm', series: chartSeries(stream, 'hr') });
  if (stream.spd) {
    if (a.sport === 'bike') defs.push({ id: 'spd', label: 'Fart', fmt: (v) => fmtNumber(v, 1), unit: ' km/t', series: chartSeries(stream, 'spd', { map: (v) => v * 3.6 }) });
    else defs.push({ id: 'spd', label: 'Tempo', fmt: (v) => fmtClock(v), unit: a.sport === 'swim' ? ' /100 m' : ' /km', series: chartSeries(stream, 'spd', { map: (v) => (v > 0.4 ? (a.sport === 'swim' ? 100 : 1000) / v : null) }) });
  }
  if (stream.pwr) defs.push({ id: 'pwr', label: 'Watt', fmt: (v) => fmtNumber(v), unit: ' W', series: chartSeries(stream, 'pwr') });
  const alts = (stream.alt ?? []).filter((v) => v != null);
  if (alts.length && a.sport !== 'swim' && Math.max(...alts) - Math.min(...alts) >= 3) defs.push({ id: 'alt', label: 'Højde', fmt: (v) => fmtNumber(v), unit: ' m', series: chartSeries(stream, 'alt') });
  if (stream.cad) defs.push({ id: 'cad', label: 'Kadence', fmt: (v) => fmtNumber(v), unit: '', series: chartSeries(stream, 'cad') });
  return defs.filter((d) => d.series.some((p) => p.value != null));
}

function charts(a, stream) {
  const defs = chartDefs(a, stream);
  if (!defs.length) return '';
  if (!defs.some((d) => d.id === view.chart)) view.chart = defs[0].id;
  const d = defs.find((x) => x.id === view.chart);
  const pts = d.series.map((p) => ({ label: `${Math.round(p.min)} min`, value: p.value }));
  return h`<h3>Kurver</h3>
    <div class="chips" role="group" aria-label="Kurve">${defs.map((x) => h`<button class="chip" data-detail-chart="${x.id}" aria-pressed="${x.id === view.chart}">${x.label}</button>`)}</div>
    ${raw(lineChart({ id: 'detail-chart', points: pts, fmt: d.fmt, auto: true, fill: d.id !== 'spd', color: 'var(--accent)' }))}
    ${d.id === 'spd' && a.sport !== 'bike' ? h`<p class="tiny muted">Lavere er hurtigere.</p>` : ''}`;
}

function splitTable(a, stream) {
  const m = SPLIT_METERS[a.sport] ?? 1000;
  const sp = splits(stream, m);
  if (sp.length < 2) return '';
  const best = Math.min(...sp.filter((x) => !x.partial).map((x) => x.pace));
  const label = a.sport === 'swim' ? '100 m' : a.sport === 'bike' ? '5 km' : 'km';
  return h`<h3>Mellemtider pr. ${label}</h3>
    <div class="table-scroll"><table class="data split-table"><thead><tr><th>#</th><th>Tid</th><th>${a.sport === 'bike' ? 'Fart' : 'Tempo'}</th>${sp.some((x) => x.hr) ? h`<th>Puls</th>` : ''}${sp.some((x) => x.pwr) ? h`<th>Watt</th>` : ''}${sp.some((x) => x.gain) ? h`<th>↑ m</th>` : ''}</tr></thead>
    <tbody>${sp.map((x) => h`<tr class="${!x.partial && x.pace === best ? 'best-split' : ''}"><td>${x.partial ? `${fmtNumber(x.dist)} m` : x.n}</td><td>${fmtClock(x.sec)}</td><td>${paceText(a.sport, x.speed)}</td>${sp.some((y) => y.hr) ? h`<td>${x.hr ?? '–'}</td>` : ''}${sp.some((y) => y.pwr) ? h`<td>${x.pwr ?? '–'}</td>` : ''}${sp.some((y) => y.gain) ? h`<td>${x.gain}</td>` : ''}</tr>`)}</tbody></table></div>
    <p class="tiny muted">Den hurtigste mellemtid er markeret.</p>`;
}

function route(stream, game) {
  const r = routePath(stream, { w: 320, h: 200, privacyZone: game.settings.privacyZone });
  if (!r) return '';
  return h`<h3>Rute</h3>
    <svg class="route-svg" viewBox="0 0 320 200" role="img" aria-label="Rutens form">
      <path d="${r.d}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${r.start[0]}" cy="${r.start[1]}" r="6" fill="var(--good)" stroke="var(--surface)" stroke-width="2"/>
      <circle cx="${r.end[0]}" cy="${r.end[1]}" r="6" fill="var(--bad)" stroke="var(--surface)" stroke-width="2"/>
    </svg>
    <p class="tiny muted">🟢 start · 🔴 slut. Ruten tegnes på din enhed${game.settings.privacyZone ? ', og privatzonen er skjult' : ''}.</p>`;
}

function bestEfforts(a) {
  const b = a.summary?.best;
  if (!b) return '';
  const rows = [];
  for (const [m, sec] of Object.entries(b.dist ?? {})) rows.push([`${Number(m) >= 1000 ? `${fmtNumber(m / 1000, Number(m) % 1000 ? 1 : 0)} km` : `${m} m`}`, fmtClock(sec)]);
  for (const [sec, w] of Object.entries(b.win ?? {})) rows.push([`${sec / 60} min`, w.pwr ? `${fmtNumber(w.pwr)} W` : paceText(a.sport, w.spd)]);
  if (!rows.length) return '';
  return h`<h3>Bedste præstationer på turen</h3>
    <table class="data"><tbody>${rows.map(([k, v]) => h`<tr><td>${k}</td><td>${v}</td></tr>`)}</tbody></table>`;
}

export function renderActivityDetail(a, stream, game) {
  if (!stream) {
    return html`<section class="act-detail"><h3>Nøgletal</h3>${keyStats(a, null, game)}${zones(a, game)}
      ${raw(needsStreams('Kurver, mellemtider og rute kræver data sekund for sekund.'))}</section>`;
  }
  return html`<section class="act-detail">
    <h3>Nøgletal</h3>${keyStats(a, stream, game)}
    ${zones(a, game)}${charts(a, stream)}${splitTable(a, stream)}${route(stream, game)}${bestEfforts(a)}
  </section>`;
}

/** Åbn et kort med udvidede detaljer (dataserien hentes fra IndexedDB). */
export async function openCardDetail(card, game) {
  openModal(cardDetail(card, game));
  if (card.type !== 'activity') return;
  const slot = document.querySelector('#modal-root #act-detail');
  if (!slot) return;
  slot.innerHTML = '<p class="small muted">Henter detaljer …</p>';
  let stream = null;
  try { stream = await db.getStream(card.activity.id); } catch { /* ingen serie */ }
  const draw = () => {
    const el = document.querySelector('#modal-root #act-detail');
    if (!el) return;
    el.innerHTML = renderActivityDetail(card.activity, stream, game);
    el.querySelectorAll('[data-detail-chart]').forEach((b) => b.addEventListener('click', () => { view.chart = b.dataset.detailChart; draw(); }));
    const chartEl = el.querySelector('#detail-chart')?.parentElement;
    if (chartEl && stream) {
      const d = chartDefs(card.activity, stream).find((x) => x.id === view.chart);
      const pts = d.series.map((p) => ({ label: `${Math.round(p.min)} min`, value: p.value }));
      attachTooltip(chartEl, (i) => `<b>${pts[i].label}</b><div class="t-row"><span>${d.label}</span><b>${pts[i].value == null ? '–' : d.fmt(pts[i].value) + d.unit}</b></div>`, { line: true, points: lineYs(pts, { auto: true }) });
    }
  };
  draw();
}

