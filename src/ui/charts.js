// Små, afhængighedsfrie SVG-grafer med hover-tooltip.
import { escapeHtml } from '../util/format.js';

const W = 340;
const H = 190;
const PAD = { l: 34, r: 8, t: 10, b: 24 };

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
}

function yAxis(max, fmt, min = 0) {
  const ticks = [min, (min + max) / 2, max];
  const ih = H - PAD.t - PAD.b;
  const y = (t) => PAD.t + ih - ((t - min) / (max - min)) * ih;
  return `<g class="grid">${ticks.map((t) => `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(t)}" y2="${y(t)}"/>`).join('')}</g>
    <g class="axis">${ticks.map((t) => `<text x="${PAD.l - 6}" y="${y(t) + 4}" text-anchor="end">${escapeHtml(fmt(t))}</text>`).join('')}</g>`;
}

/** Y-domæne. auto = tæt om dataene (fx tempo), ellers fra 0. */
function domain(vals, { auto = false, band = null, minMax = 0 } = {}) {
  const hi = Math.max(...vals, band?.to ?? 0, minMax);
  if (!auto || !vals.length) return { min: 0, max: niceMax(hi) };
  const lo = Math.min(...vals);
  const pad = Math.max((hi - lo) * 0.25, Math.abs(hi) * 0.02, 1e-6);
  const step = niceMax((hi - lo + 2 * pad) / 2) / 5;
  const min = Math.max(0, Math.floor((lo - pad) / step) * step);
  const max = Math.ceil((hi + pad) / step) * step;
  return { min, max: max > min ? max : min + step };
}

/** Path for en søjle med 4px runde hjørner i toppen og flad bund. */
function topRounded(x, y, w, h, r = 4) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/**
 * Stablede søjler. rows: [{ label, values: { key: number } }], series: [{ key, name, color }].
 */
export function stackedBars({ id, rows, series, fmt = (v) => v, tooltip }) {
  const totals = rows.map((r) => series.reduce((s, x) => s + (r.values[x.key] || 0), 0));
  const max = niceMax(Math.max(...totals, 0));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const step = iw / rows.length;
  const bw = Math.min(26, step * 0.62);
  let bars = '';
  let hits = '';
  let labels = '';
  rows.forEach((r, i) => {
    const x = PAD.l + i * step + (step - bw) / 2;
    let y = PAD.t + ih;
    const visible = series.filter((s) => (r.values[s.key] || 0) > 0);
    visible.forEach((s, k) => {
      const h = ((r.values[s.key] || 0) / max) * ih;
      y -= h;
      const isTop = k === visible.length - 1;
      const gap = k > 0 ? 2 : 0; // 2 px flade-mellemrum mellem segmenter
      const hh = Math.max(0, h - gap);
      bars += isTop
        ? `<path d="${topRounded(x, y, bw, hh)}" fill="${s.color}"/>`
        : `<rect x="${x}" y="${y}" width="${bw}" height="${hh}" fill="${s.color}"/>`;
    });
    hits += `<rect class="hit" data-i="${i}" x="${PAD.l + i * step}" y="${PAD.t}" width="${step}" height="${ih}"/>`;
    if ((rows.length - 1 - i) % Math.ceil(rows.length / 7) === 0) {
      labels += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${escapeHtml(r.label)}</text>`;
    }
  });
  return `<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Stablet søjlediagram">
    ${yAxis(max, fmt)}<g>${bars}</g><g class="axis">${labels}</g><g>${hits}</g></svg><div class="tooltip"></div></div>`;
}

/** Linjediagram med én serie. points: [{ label, value }] */
export function lineChart({ id, points, color = 'var(--accent)', fmt = (v) => v, band = null, minMax = 0, labelFmt = null, fill = true, auto = false }) {
  const vals = points.map((p) => p.value).filter((v) => v != null);
  const { min, max } = domain(vals, { auto, band, minMax });
  const yOf = (v) => PAD.t + (H - PAD.t - PAD.b) - ((v - min) / (max - min)) * (H - PAD.t - PAD.b);
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const step = points.length > 1 ? iw / (points.length - 1) : 0;
  const xy = points.map((p, i) => [PAD.l + i * step, p.value == null ? null : yOf(p.value)]);
  let d = '';
  let pen = false;
  xy.forEach(([x, y]) => { if (y == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)} `; pen = true; });
  const firstIdx = xy.findIndex((p) => p[1] != null);
  const lastIdx = xy.length - 1 - [...xy].reverse().findIndex((p) => p[1] != null);
  const area = fill && firstIdx >= 0 && !xy.some((p, i) => i >= firstIdx && i <= lastIdx && p[1] == null)
    ? `${d} L${xy[lastIdx][0]},${PAD.t + ih} L${xy[firstIdx][0]},${PAD.t + ih} Z` : '';
  const last = firstIdx >= 0 ? xy[lastIdx] : null;
  const lastPoint = firstIdx >= 0 ? points[lastIdx] : null;
  const bandRect = band ? `<rect x="${PAD.l}" width="${W - PAD.l - PAD.r}" y="${yOf(band.to)}" height="${yOf(band.from) - yOf(band.to)}" fill="${band.color ?? 'var(--good)'}" opacity=".12"/>` : '';
  const every = Math.ceil(points.length / 6);
  const labels = points.map((p, i) => ((points.length - 1 - i) % every === 0)
    ? `<text x="${xy[i][0]}" y="${H - 6}" text-anchor="middle">${escapeHtml(p.label)}</text>` : '').join('');
  const hits = points.map((p, i) => `<rect class="hit" data-i="${i}" x="${xy[i][0] - step / 2}" y="${PAD.t}" width="${Math.max(step, 10)}" height="${ih}"/>`).join('');
  return `<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Linjediagram">
    ${yAxis(max, fmt, min)}
    ${bandRect}
    ${area ? `<path d="${area}" fill="${color}" opacity=".12"/>` : ''}
    <path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <line class="crosshair" x1="0" x2="0" y1="${PAD.t}" y2="${PAD.t + ih}" stroke="var(--text-3)" stroke-dasharray="3 3" visibility="hidden"/>
    <circle class="marker" r="5" fill="${color}" stroke="var(--surface)" stroke-width="2" visibility="hidden"/>
    ${last ? `<circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${color}" stroke="var(--surface)" stroke-width="2"/>
      <text x="${last[0] - 6}" y="${last[1] - 9}" text-anchor="end" fill="var(--text)" font-size="11" font-weight="700">${escapeHtml((labelFmt ?? fmt)(lastPoint.value))}</text>` : ''}
    <g class="axis">${labels}</g><g>${hits}</g></svg><div class="tooltip"></div></div>`;
}

/** Tilknyt hover/tap-tooltip til en graf. tooltip(i) returnerer HTML. */
export function attachTooltip(container, tooltip, { line = false, points = [] } = {}) {
  const chart = container.querySelector('.chart');
  if (!chart) return;
  const tip = chart.querySelector('.tooltip');
  const svg = chart.querySelector('svg');
  const show = (el) => {
    const i = Number(el.dataset.i);
    tip.innerHTML = tooltip(i);
    tip.classList.add('show');
    const box = chart.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2 - box.left;
    tip.style.left = `${Math.min(Math.max(0, cx - 75), box.width - 160)}px`;
    tip.style.top = `0px`;
    if (line) {
      const scale = svg.viewBox.baseVal.width / svg.getBoundingClientRect().width;
      const x = cx * scale;
      const ch = svg.querySelector('.crosshair');
      ch.setAttribute('x1', x); ch.setAttribute('x2', x); ch.setAttribute('visibility', 'visible');
      const m = svg.querySelector('.marker');
      m.setAttribute('cx', x); m.setAttribute('cy', points[i]); m.setAttribute('visibility', 'visible');
    }
  };
  const hide = () => {
    tip.classList.remove('show');
    svg.querySelector('.crosshair')?.setAttribute('visibility', 'hidden');
    svg.querySelector('.marker')?.setAttribute('visibility', 'hidden');
  };
  chart.querySelectorAll('.hit').forEach((el) => {
    el.addEventListener('pointerenter', () => show(el));
    el.addEventListener('click', () => show(el));
  });
  chart.addEventListener('pointerleave', hide);
}

/** y-koordinater for linjediagrammets punkter (til markøren). */
export function lineYs(points, { band = null, minMax = 0, auto = false } = {}) {
  const { min, max } = domain(points.map((p) => p.value).filter((v) => v != null), { auto, band, minMax });
  const ih = H - PAD.t - PAD.b;
  return points.map((p) => (p.value == null ? -100 : PAD.t + ih - ((p.value - min) / (max - min)) * ih));
}
