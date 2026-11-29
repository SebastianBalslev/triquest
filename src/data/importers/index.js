// Indgang for al import. Nye kilder (fx officiel Garmin Connect API) tilføjes som en ny "importer"
// med samme kontrakt: { id, label, accepts(file), parse(file) → Promise<{activities, errors}> }.
import { parseFitFile } from './fit.js';
import { parseGarminCsv } from './csv.js';
import { dedupe } from './dedupe.js';

export const importers = [
  {
    id: 'fit',
    label: 'FIT-fil (Garmin-enhed)',
    accepts: (file) => /\.fit$/i.test(file.name),
    async parse(file) {
      try {
        return { activities: await parseFitFile(await file.arrayBuffer(), file.name), errors: [] };
      } catch (e) {
        return { activities: [], errors: [`${file.name}: kunne ikke læses som FIT (${e?.message ?? e})`] };
      }
    },
  },
  {
    id: 'csv',
    label: 'CSV fra Garmin Connect',
    accepts: (file) => /\.csv$/i.test(file.name) || file.type === 'text/csv',
    async parse(file) {
      const res = parseGarminCsv(await file.text());
      return { activities: res.activities, errors: res.errors.map((e) => `${file.name}: ${e}`) };
    },
  },
  // Fremtid: { id: 'garmin-api', label: 'Garmin Connect', ... } – kræver godkendelse i Garmins udviklerprogram og en backend til OAuth.
];

/** Importér filer og flet dem med eksisterende aktiviteter. */
export async function importFiles(files, existing = []) {
  const parsed = [];
  const errors = [];
  for (const file of files) {
    const imp = importers.find((i) => i.accepts(file));
    if (!imp) { errors.push(`${file.name}: ukendt filtype (brug .fit eller .csv)`); continue; }
    const res = await imp.parse(file);
    parsed.push(...res.activities);
    errors.push(...res.errors);
  }
  const before = existing.length;
  const { activities, duplicates } = dedupe(parsed, existing);
  return { activities, added: activities.length - before, duplicates, errors, parsed: parsed.length };
}

export { dedupe } from './dedupe.js';
export { parseGarminCsv } from './csv.js';
export { parseFitFile } from './fit.js';
