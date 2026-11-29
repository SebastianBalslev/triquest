// CSV-import fra Garmin Connect ("Eksportér CSV" under Aktiviteter).
// Kolonnenavnene følger brugerens sprog – vi understøtter dansk og engelsk.
import { makeActivity } from './normalize.js';

export const COLUMN_ALIASES = {
  type: ['aktivitetstype', 'activity type', 'type'],
  date: ['dato', 'date', 'starttidspunkt', 'start time'],
  title: ['titel', 'title', 'navn', 'name'],
  distance: ['distance', 'afstand'],
  time: ['tid', 'time', 'varighed', 'duration', 'samlet tid', 'moving time'],
  avgHr: ['gns. puls', 'gns puls', 'gennemsnitlig puls', 'avg hr', 'average heart rate', 'avg heart rate'],
  maxHr: ['maks. puls', 'maks puls', 'max. puls', 'maksimal puls', 'max hr', 'max heart rate'],
  ascent: ['samlet stigning', 'total ascent', 'stigning', 'ascent', 'højdemeter'],
  waterTemp: ['vandtemperatur', 'water temperature', 'gns. temperatur', 'avg temperature', 'min. temp', 'min temp'],
};

const DANISH_HINTS = ['aktivitetstype', 'dato', 'tid', 'gns. puls', 'maks. puls', 'samlet stigning', 'titel'];

/** Simpel CSV-parser med understøttelse af citationstegn og , ; eller tab som separator. */
export function parseCsvText(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let inQ = false;
  for (const c of firstLine) {
    if (c === '"') inQ = !inQ;
    else if (!inQ && c in counts) counts[c]++;
  }
  const sep = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [];
  let field = '';
  inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== '')) rows.push(row);
  return rows;
}

const clean = (h) => h.trim().toLowerCase().replace(/\s+/g, ' ');

export function mapColumns(header) {
  const cols = header.map(clean);
  const map = {};
  for (const [key, aliases] of Object.entries(COLUMN_ALIASES)) {
    // Præcist match først, derefter "starter med" (fx "Distance (km)").
    let idx = cols.findIndex((c) => aliases.includes(c));
    if (idx === -1) idx = cols.findIndex((c) => aliases.some((a) => c.startsWith(a + ' ') || c.startsWith(a + '(')));
    if (idx !== -1) map[key] = idx;
  }
  const locale = cols.some((c) => DANISH_HINTS.includes(c)) ? 'da' : 'en';
  return { map, locale };
}

/**
 * Tal i Garmin-eksport: "1,234.5" (en), "1.234,5" (da), "10,02" (da), "--" = mangler.
 */
export function parseNumber(raw, locale = 'en') {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/\s/g, '').replace(/[^\d.,\-]/g, '');
  if (!s || s === '-' || s === '--') return null;
  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  if (hasDot && hasComma) {
    // Den sidste separator er decimaltegnet.
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (hasComma) {
    const parts = s.split(',');
    const thousands = parts.length > 2 || (locale === 'en' && parts[1]?.length === 3);
    s = thousands ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (hasDot) {
    const parts = s.split('.');
    const thousands = parts.length > 2 || (locale === 'da' && parts[1]?.length === 3);
    if (thousands) s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** "01:02:03", "45:12", "00:45:12.5", "1:02:03,4" → sekunder. */
export function parseDuration(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s || s === '--') return null;
  const parts = s.replace(',', '.').split(':').map(Number);
  if (parts.some((p) => Number.isNaN(p))) return null;
  return Math.round(parts.reduce((acc, p) => acc * 60 + p, 0));
}

/** "2026-11-02 06:15:00", "2026-11-02T06:15:00", "02-11-2026 06:15", "02.11.2026 06:15" → epoch ms (lokal tid). */
export function parseDate(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)).getTime();
  m = s.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})[ T]?(\d{1,2})?:?(\d{2})?(?::(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime();
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

/**
 * Distance: Garmin skriver km for løb/cykel og meter for svømning.
 * Vi gætter enheden ud fra sportsgren og størrelse.
 */
export function toMeters(value, sport, header = '') {
  if (value == null) return 0;
  const h = header.toLowerCase();
  if (/\(m\)|meter/.test(h)) return value;
  if (/\(km\)/.test(h)) return value * 1000;
  if (sport === 'swim') return value < 20 ? value * 1000 : value; // 1,5 → km, 1500 → m
  return value > 1000 ? value : value * 1000;
}

/** Parse en hel Garmin Connect CSV-tekst til aktiviteter. */
export function parseGarminCsv(text, { source = 'csv' } = {}) {
  const rows = parseCsvText(text);
  if (rows.length < 2) return { activities: [], errors: ['Filen indeholder ingen aktiviteter.'] };
  const header = rows[0];
  const { map, locale } = mapColumns(header);
  const errors = [];
  if (map.type == null || map.date == null) {
    return { activities: [], errors: ['Kunne ikke finde kolonnerne "Aktivitetstype"/"Activity Type" og "Dato"/"Date".'] };
  }
  const get = (row, key) => (map[key] == null ? null : row[map[key]]);
  const activities = [];
  rows.slice(1).forEach((row, i) => {
    try {
      const start = parseDate(get(row, 'date'));
      if (start == null) throw new Error('ugyldig dato');
      const rawType = get(row, 'type');
      const a = makeActivity({ source, rawType, name: get(row, 'title'), start, duration: 0 });
      a.duration = parseDuration(get(row, 'time')) ?? 0;
      a.distance = Math.round(toMeters(parseNumber(get(row, 'distance'), locale), a.sport, header[map.distance] ?? ''));
      a.avgHr = parseNumber(get(row, 'avgHr'), locale) || null;
      a.maxHr = parseNumber(get(row, 'maxHr'), locale) || null;
      a.ascent = parseNumber(get(row, 'ascent'), locale);
      a.waterTemp = a.sport === 'swim' ? parseNumber(get(row, 'waterTemp'), locale) : null;
      activities.push(a);
    } catch (e) {
      errors.push(`Række ${i + 2}: ${e.message}`);
    }
  });
  return { activities, errors };
}
