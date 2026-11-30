// Dataserier: nedsampling og resuméer. Ren JS (ingen DOM).
//
// Stream = { id, start (epoch ms), t: [sek. fra start], hr, spd (m/s), dist (m), pwr (W), cad, alt (m), temp (°C), lat, lon }
// Kanaler uden data udelades. Manglende punkter er null.
//
// Resumé (gemmes på aktiviteten som a.summary, så spilmotoren ikke skal læse rå serier):
// { v, n, hasHr, hasGps, hasPower, hrHist: {min, sec: []}, hrSpeed: {bucket, bins: {bpm: [sek, sumFart]}},
//   avgSpeed, avgPower, avgHr, ef, drift, halves: {first, second}, avgCad, best: { dist: {meter: sek}, win: {sek: {spd, pwr, hr}} }, cells: [] }
import { STREAMS, EFFORTS } from '../config/streams.js';
import { cellsFromTrack } from './geo.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Nedsampl rå records ({ t: epoch ms, hr, spd, dist, pwr, cad, alt, temp, lat, lon }) til højst ét punkt pr. intervalSec.
 * Puls, fart, watt, kadence og temperatur midles i hvert interval; distance, højde og position tages fra det sidste punkt.
 */
export function downsample(records, start, intervalSec = STREAMS.intervalSec) {
  const out = { start, t: [] };
  for (const ch of STREAMS.channels) out[ch] = [];
  const mean = ['hr', 'spd', 'pwr', 'cad', 'temp'];
  const last = ['dist', 'alt', 'lat', 'lon'];
  let bucket = null;
  let acc = null;
  const flush = () => {
    if (!acc) return;
    out.t.push(bucket * intervalSec);
    for (const ch of mean) out[ch].push(acc[ch].n ? Math.round((acc[ch].s / acc[ch].n) * 100) / 100 : null);
    for (const ch of last) out[ch].push(acc[ch]);
  };
  const sorted = records.filter((r) => Number.isFinite(r.t)).sort((a, b) => a.t - b.t);
  for (const r of sorted) {
    const sec = (r.t - start) / 1000;
    if (sec < 0) continue;
    const b = Math.floor(sec / intervalSec);
    if (b !== bucket) {
      flush();
      bucket = b;
      acc = Object.fromEntries(mean.map((c) => [c, { s: 0, n: 0 }]));
      for (const c of last) acc[c] = null;
    }
    for (const c of mean) { const v = num(r[c]); if (v != null) { acc[c].s += v; acc[c].n++; } }
    for (const c of last) { const v = num(r[c]); if (v != null) acc[c] = v; }
  }
  flush();
  for (const ch of STREAMS.channels) if (!out[ch].some((v) => v != null)) delete out[ch];
  if (out.lat && out.lon) {
    for (let i = 0; i < out.t.length; i++) {
      if (out.lat[i] != null) out.lat[i] = Math.round(out.lat[i] * 1e6) / 1e6;
      if (out.lon[i] != null) out.lon[i] = Math.round(out.lon[i] * 1e6) / 1e6;
    }
  }
  return out;
}

/** Varighed (sek.) for hvert punkt – tiden til næste punkt (højst 2 intervaller, så pauser ikke tæller). */
function dts(t, maxGap = STREAMS.intervalSec * 2) {
  return t.map((v, i) => (i < t.length - 1 ? Math.min(maxGap, Math.max(0, t[i + 1] - v)) : Math.min(maxGap, STREAMS.intervalSec)));
}

/** Pulshistogram: sekunder pr. slag/min. */
export function hrHistogram(stream) {
  if (!stream.hr) return null;
  const d = dts(stream.t);
  const vals = stream.hr.map((h) => (h ? Math.round(h) : null));
  const valid = vals.filter((h) => h && h > 30 && h < 240);
  if (!valid.length) return null;
  const min = Math.min(...valid);
  const sec = new Array(Math.max(...valid) - min + 1).fill(0);
  vals.forEach((h, i) => { if (h && h > 30 && h < 240) sec[h - min] += d[i]; });
  return { min, sec };
}

/** Fordeling af fart pr. pulsspand (til tempo ved samme puls). */
function hrSpeedBins(stream, bucket = EFFORTS.hrSpeedBucket) {
  if (!stream.hr || !stream.spd) return null;
  const d = dts(stream.t);
  const bins = {};
  stream.hr.forEach((h, i) => {
    const s = stream.spd[i];
    if (!h || s == null || s <= 0.5) return;
    const k = Math.floor(h / bucket) * bucket;
    bins[k] ??= [0, 0];
    bins[k][0] += d[i];
    bins[k][1] += s * d[i];
  });
  for (const k of Object.keys(bins)) bins[k] = [Math.round(bins[k][0]), Math.round(bins[k][1] * 10) / 10];
  return { bucket, bins };
}

/** Korteste tid (sek.) til at tilbagelægge `meters` et vilkårligt sted i turen (glidende vindue over distancen). */
export function bestDistanceTime(t, dist, meters) {
  if (!dist || dist.length < 2) return null;
  const pts = [];
  for (let i = 0; i < t.length; i++) if (dist[i] != null) pts.push([t[i], dist[i]]);
  if (!pts.length || pts.at(-1)[1] - pts[0][1] < meters) return null;
  let best = Infinity;
  let j = 0;
  for (let i = 0; i < pts.length; i++) {
    // Find første punkt j, hvor distancen fra j til i er mindst `meters`; flyt j fremad, så længe det stadig gælder.
    while (j < i && pts[i][1] - pts[j + 1][1] >= meters) j++;
    const covered = pts[i][1] - pts[j][1];
    if (covered >= meters) {
      // Interpolér tidspunktet, hvor præcis `meters` blev nået mellem punkt i-1 og i.
      const [tPrev, dPrev] = i > 0 ? pts[i - 1] : pts[i];
      const over = covered - meters;
      const seg = pts[i][1] - dPrev;
      if (seg > 0 && over <= seg) best = Math.min(best, pts[i][0] - (over / seg) * (pts[i][0] - tPrev) - pts[j][0]);
      else if (seg <= 0) best = Math.min(best, pts[i][0] - pts[j][0]);
    }
  }
  return Number.isFinite(best) ? Math.round(best) : null;
}

/** Bedste gennemsnit over et tidsvindue (glidende vindue over tiden) – for fart, watt og puls i samme vindue. */
export function bestWindow(stream, sec, key = 'spd') {
  const vals = stream[key];
  if (!vals || !stream.t.length || stream.t.at(-1) - stream.t[0] < sec) return null;
  const d = dts(stream.t);
  let best = null;
  let j = 0;
  let sum = 0;
  let dur = 0;
  const acc = { hr: 0, hrDur: 0, pwr: 0, pwrDur: 0, spd: 0, spdDur: 0 };
  const add = (i, sign) => {
    const w = d[i] * sign;
    if (vals[i] != null) { sum += vals[i] * w; dur += w; }
    for (const k of ['hr', 'pwr', 'spd']) if (stream[k]?.[i] != null) { acc[k] += stream[k][i] * w; acc[`${k}Dur`] += w; }
  };
  for (let i = 0; i < stream.t.length; i++) {
    add(i, 1);
    while (stream.t[i] + d[i] - stream.t[j] > sec && j < i) { add(j, -1); j++; }
    if (stream.t[i] + d[i] - stream.t[j] >= sec * 0.98 && dur > sec * 0.8) {
      const avg = sum / dur;
      if (!best || avg > best.value) {
        best = {
          value: avg,
          spd: acc.spdDur ? acc.spd / acc.spdDur : null,
          pwr: acc.pwrDur ? acc.pwr / acc.pwrDur : null,
          hr: acc.hrDur ? acc.hr / acc.hrDur : null,
        };
      }
    }
  }
  if (!best) return null;
  const r = (v, k = 10) => (v == null ? null : Math.round(v * k) / k);
  return { spd: r(best.spd, 1000), pwr: r(best.pwr), hr: r(best.hr) };
}

function weightedMean(vals, d, from = 0, to = vals?.length ?? 0) {
  if (!vals) return null;
  let s = 0; let w = 0;
  for (let i = from; i < to; i++) if (vals[i] != null && vals[i] > 0) { s += vals[i] * d[i]; w += d[i]; }
  return w ? s / w : null;
}

/**
 * Pulsdrift (aerob afkobling): forholdet fart/puls (eller watt/puls) i første vs. anden halvdel.
 * Positiv værdi = pulsen steg i forhold til farten. Under 5 % = god grundform.
 */
export function heartRateDrift(stream, minSec = EFFORTS.minDriftSec) {
  if (!stream.hr || !stream.t.length || stream.t.at(-1) - stream.t[0] < minSec) return null;
  const out = stream.pwr && stream.pwr.some((v) => v > 0) ? stream.pwr : stream.spd;
  if (!out) return null;
  const d = dts(stream.t);
  const mid = stream.t[0] + (stream.t.at(-1) - stream.t[0]) / 2;
  const half = stream.t.findIndex((v) => v >= mid);
  const r1 = weightedMean(out, d, 0, half) / weightedMean(stream.hr, d, 0, half);
  const r2 = weightedMean(out, d, half) / weightedMean(stream.hr, d, half);
  if (!Number.isFinite(r1) || !Number.isFinite(r2) || r1 <= 0) return null;
  return Math.round(((r1 - r2) / r1) * 1000) / 10;
}

/** Tid (sek.) for første og anden halvdel af distancen – til negativ split. */
export function distanceHalves(stream) {
  const { t, dist } = stream;
  if (!dist || t.length < 4) return null;
  const pts = [];
  for (let i = 0; i < t.length; i++) if (dist[i] != null) pts.push([t[i], dist[i]]);
  if (pts.length < 4) return null;
  const total = pts.at(-1)[1] - pts[0][1];
  if (total <= 0) return null;
  const mid = pts[0][1] + total / 2;
  const k = pts.findIndex((p) => p[1] >= mid);
  if (k <= 0) return null;
  const [t0, d0] = pts[k - 1];
  const [t1, d1] = pts[k];
  const tm = d1 > d0 ? t0 + ((mid - d0) / (d1 - d0)) * (t1 - t0) : t1;
  return { first: Math.round(tm - pts[0][0]), second: Math.round(pts.at(-1)[0] - tm) };
}

/** Beregn resuméet for én aktivitets dataserie. */
export function summarizeStream(stream, activity = {}) {
  const d = dts(stream.t);
  const sport = activity.sport;
  const avgHr = weightedMean(stream.hr, d);
  const avgSpeed = weightedMean(stream.spd, d);
  const avgPower = weightedMean(stream.pwr, d);
  const hasPower = Boolean(stream.pwr && avgPower);
  const best = { dist: {}, win: {} };
  for (const m of EFFORTS.distances[sport] ?? []) {
    const s = bestDistanceTime(stream.t, stream.dist, m);
    if (s) best.dist[m] = s;
  }
  for (const w of EFFORTS.windowsSec[sport] ?? []) {
    const r = bestWindow(stream, w, hasPower ? 'pwr' : 'spd');
    if (r) best.win[w] = r;
  }
  const out = hasPower ? avgPower : avgSpeed;
  const avgCad = stream.cad ? weightedMean(stream.cad.map((c) => (c > 0 ? c : null)), d) : null;
  return {
    v: STREAMS.summaryVersion,
    n: stream.t.length,
    hasHr: Boolean(stream.hr),
    hasGps: Boolean(stream.lat && stream.lat.some((v) => v != null)),
    hasPower,
    hrHist: hrHistogram(stream),
    hrSpeed: sport === 'run' || sport === 'swim' || sport === 'bike' ? hrSpeedBins(stream) : null,
    avgHr: avgHr ? Math.round(avgHr * 10) / 10 : null,
    avgSpeed: avgSpeed ? Math.round(avgSpeed * 1000) / 1000 : null,
    avgPower: avgPower ? Math.round(avgPower) : null,
    ef: out && avgHr ? Math.round((out / avgHr) * 10000) / 10000 : null,
    drift: heartRateDrift(stream),
    halves: distanceHalves(stream),
    avgCad: avgCad ? Math.round(avgCad) : null,
    best,
    cells: stream.lat && stream.lon ? cellsFromTrack(stream.lat, stream.lon) : [],
  };
}

/** Beregn resuméer for aktiviteter, der har en dataserie (a.stream). Bruges ved import og i tests. */
export function attachSummaries(list) {
  for (const a of list) if (a.stream) a.summary = summarizeStream(a.stream, a);
  return list;
}

/** Strava streams-API (key_by_type=true) → records til downsample(). */
export function recordsFromStrava(streams, start) {
  const time = streams.time?.data ?? [];
  const get = (k) => streams[k]?.data ?? [];
  const latlng = get('latlng');
  return time.map((sec, i) => ({
    t: start + sec * 1000,
    hr: get('heartrate')[i],
    spd: get('velocity_smooth')[i],
    dist: get('distance')[i],
    pwr: get('watts')[i],
    cad: get('cadence')[i],
    alt: get('altitude')[i],
    temp: get('temp')[i],
    lat: latlng[i]?.[0],
    lon: latlng[i]?.[1],
  }));
}

/** fit-file-parser records → records til downsample(). */
export function recordsFromFit(records, from = -Infinity, to = Infinity) {
  return records
    .map((r) => ({
      t: r.timestamp ? new Date(r.timestamp).getTime() : NaN,
      hr: r.heart_rate,
      spd: r.enhanced_speed ?? r.speed,
      dist: r.distance,
      pwr: r.power,
      cad: r.cadence,
      alt: r.enhanced_altitude ?? r.altitude,
      temp: r.temperature,
      lat: r.position_lat,
      lon: r.position_long,
    }))
    .filter((r) => r.t >= from && r.t <= to);
}
