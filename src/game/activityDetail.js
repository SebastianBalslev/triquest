// Detaljer for én aktivitet ud fra dens dataserie: mellemtider, tid i zoner, kurver, normaliseret watt og rute. Ren JS.
import { inPrivacyZone, cellId } from './geo.js';

/** Mellemtidernes længde (m) pr. sportsgren. */
export const SPLIT_METERS = { run: 1000, bike: 5000, swim: 100, other: 1000 };

/**
 * Mellemtider fra dataserien: tid, tempo/fart og gennemsnitspuls for hver `meters` (sidste stykke kan være kortere).
 */
export function splits(stream, meters) {
  if (!stream?.dist || stream.t.length < 2) return [];
  const out = [];
  let startI = 0;
  let next = meters;
  const pts = stream.t.map((t, i) => ({ t, d: stream.dist[i], hr: stream.hr?.[i], pwr: stream.pwr?.[i], alt: stream.alt?.[i] })).filter((p) => p.d != null);
  if (!pts.length) return [];
  const flush = (endI, partial) => {
    const seg = pts.slice(startI, endI + 1);
    const dist = pts[endI].d - pts[startI].d;
    const sec = pts[endI].t - pts[startI].t;
    if (dist <= 0 || sec <= 0) return;
    const hrs = seg.map((p) => p.hr).filter((v) => v);
    const pw = seg.map((p) => p.pwr).filter((v) => v != null);
    let gain = 0;
    for (let k = 1; k < seg.length; k++) if (seg[k].alt != null && seg[k - 1].alt != null && seg[k].alt > seg[k - 1].alt) gain += seg[k].alt - seg[k - 1].alt;
    out.push({
      n: out.length + 1, dist: Math.round(dist), sec: Math.round(sec), partial,
      pace: sec / (dist / meters), speed: dist / sec,
      hr: hrs.length ? Math.round(hrs.reduce((s, v) => s + v, 0) / hrs.length) : null,
      pwr: pw.length ? Math.round(pw.reduce((s, v) => s + v, 0) / pw.length) : null,
      gain: Math.round(gain),
    });
  };
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].d - pts[0].d >= next) { flush(i, false); startI = i; next += meters; }
  }
  if (pts.length - 1 > startI && pts.at(-1).d - pts[startI].d > meters * 0.1) flush(pts.length - 1, true);
  return out;
}

/** Tid i hver pulszone (sek.) ud fra pulshistogrammet og zonegrænserne [{ zone, from, to }]. */
export function zoneTime(hrHist, bounds) {
  const out = bounds.map((z) => ({ zone: z.zone, name: z.name, from: z.from, to: z.to, sec: 0 }));
  if (!hrHist?.sec) return out;
  hrHist.sec.forEach((sec, i) => {
    if (!sec) return;
    const bpm = hrHist.min + i;
    let z = out[0];
    for (const b of out) if (bpm >= b.from) z = b;
    z.sec += sec;
  });
  return out;
}

/** Normaliseret watt (30 sek. glidende gennemsnit, 4. potens) – et mål for, hvor hård en tur med svingende watt var. */
export function normalizedPower(stream, windowSec = 30) {
  if (!stream?.pwr) return null;
  const vals = stream.pwr.map((v) => v ?? 0);
  const step = stream.t.length > 1 ? Math.max(1, stream.t[1] - stream.t[0]) : 1;
  const w = Math.max(1, Math.round(windowSec / step));
  if (vals.length < w) return null;
  let sum = 0;
  const rolled = [];
  for (let i = 0; i < vals.length; i++) {
    sum += vals[i];
    if (i >= w) sum -= vals[i - w];
    if (i >= w - 1) rolled.push(sum / w);
  }
  const mean4 = rolled.reduce((s, v) => s + v ** 4, 0) / rolled.length;
  return Math.round(mean4 ** 0.25);
}

/** En kanal som højst `maxPoints` punkter (gennemsnit pr. spand) til en graf. Tid i minutter. */
export function chartSeries(stream, key, { maxPoints = 60, map = (v) => v } = {}) {
  const vals = stream?.[key];
  if (!vals || !vals.some((v) => v != null)) return [];
  const n = stream.t.length;
  const per = Math.max(1, Math.ceil(n / maxPoints));
  const out = [];
  for (let i = 0; i < n; i += per) {
    const chunk = [];
    for (let k = i; k < Math.min(n, i + per); k++) if (vals[k] != null) chunk.push(vals[k]);
    const v = chunk.length ? map(chunk.reduce((s, x) => s + x, 0) / chunk.length) : null;
    out.push({ min: stream.t[i] / 60, value: v == null || !Number.isFinite(v) ? null : v });
  }
  return out;
}

/**
 * Ruten som SVG-sti inden for en boks (w × h). Punkter i privatzonen udelades (stien brydes).
 * Returnerer { d, start, end } eller null.
 */
export function routePath(stream, { w = 320, h = 200, pad = 10, privacyZone = null } = {}) {
  if (!stream?.lat || !stream?.lon) return null;
  const pts = [];
  for (let i = 0; i < stream.t.length; i++) {
    const lat = stream.lat[i]; const lon = stream.lon[i];
    if (lat == null || lon == null) { pts.push(null); continue; }
    pts.push(privacyZone && inPrivacyZone(cellId(lat, lon), privacyZone) ? null : [lat, lon]);
  }
  const valid = pts.filter(Boolean);
  if (valid.length < 2) return null;
  const lats = valid.map((p) => p[0]); const lons = valid.map((p) => p[1]);
  const minLat = Math.min(...lats); const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons); const maxLon = Math.max(...lons);
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = (maxLon - minLon) * k || 1e-9; const spanY = maxLat - minLat || 1e-9;
  const scale = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY);
  const ox = (w - spanX * scale) / 2; const oy = (h - spanY * scale) / 2;
  const xy = (p) => [ox + (p[1] - minLon) * k * scale, h - oy - (p[0] - minLat) * scale];
  let d = ''; let pen = false;
  for (const p of pts) {
    if (!p) { pen = false; continue; }
    const [x, y] = xy(p);
    d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)} `;
    pen = true;
  }
  return { d: d.trim(), start: xy(valid[0]), end: xy(valid.at(-1)) };
}
