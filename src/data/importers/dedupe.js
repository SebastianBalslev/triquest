// Dubletfjernelse: samme sportsgren, start inden for 60 sek. og næsten samme distance = én aktivitet.
export const START_TOLERANCE_MS = 60 * 1000;

export function nearlySameDistance(a, b) {
  const da = a || 0;
  const db = b || 0;
  if (da === 0 && db === 0) return true;
  const diff = Math.abs(da - db);
  return diff <= 50 || diff / Math.max(da, db) <= 0.05; // 50 m eller 5 %
}

export function isDuplicate(a, b) {
  return a.sport === b.sport
    && Math.abs(a.start - b.start) <= START_TOLERANCE_MS
    && nearlySameDistance(a.distance, b.distance);
}

/** Antal udfyldte felter – den "rigeste" version vinder. */
function richness(a) {
  return ['avgHr', 'maxHr', 'ascent', 'waterTemp', 'name', 'distance', 'duration'].filter((k) => a[k] != null && a[k] !== 0).length
    + (a.source === 'fit' ? 0.5 : 0)
    + (a.stream || a.summary ? 3 : 0);
}

/** Flet to dubletter: behold den rigeste og udfyld huller fra den anden. */
export function mergeDuplicates(a, b) {
  const [keep, other] = richness(b) > richness(a) ? [b, a] : [a, b];
  const merged = { ...keep };
  for (const [k, v] of Object.entries(other)) {
    if ((merged[k] == null || merged[k] === 0) && v != null) merged[k] = v;
  }
  merged.id = keep.id;
  return merged;
}

/**
 * Fjern dubletter i en liste. Returnerer { activities, duplicates } hvor duplicates er antallet af fjernede.
 * `existing` er allerede gemte aktiviteter; nye dubletter af dem flettes ind i den gemte (id bevares).
 */
export function dedupe(incoming, existing = []) {
  const all = [...existing.map((a) => ({ a, old: true })), ...incoming.map((a) => ({ a, old: false }))]
    .sort((x, y) => x.a.start - y.a.start);
  const out = [];
  let duplicates = 0;
  for (const item of all) {
    let hit = -1;
    for (let i = out.length - 1; i >= 0; i--) {
      if (item.a.start - out[i].a.start > START_TOLERANCE_MS) break;
      if (isDuplicate(out[i].a, item.a)) { hit = i; break; }
    }
    if (hit === -1) {
      out.push(item);
    } else {
      duplicates++;
      const prev = out[hit];
      const merged = mergeDuplicates(prev.a, item.a);
      if (prev.old) merged.id = prev.a.id;
      out[hit] = { a: merged, old: prev.old, changed: true };
    }
  }
  return { activities: out.map((x) => x.a), duplicates };
}
