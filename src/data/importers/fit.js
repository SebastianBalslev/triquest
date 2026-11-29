// FIT-import via fit-file-parser (vendor/). En multisport-fil (triatlon) giver én aktivitet pr. session.
import FitParser from '../../../vendor/fit-file-parser.js';
import { makeActivity } from './normalize.js';
import { downsample, recordsFromFit } from '../../game/streams.js';

const parser = () => new FitParser({ force: true, speedUnit: 'm/s', lengthUnit: 'm', temperatureUnit: 'celsius', mode: 'list' });

function avg(list) {
  const v = list.filter((x) => Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** Omdan parset FIT-data til aktiviteter. Eksporteret separat, så den kan testes uden binære filer. */
export function activitiesFromFitData(data, fileName = '') {
  const sessions = data.sessions?.length ? data.sessions : [];
  const records = data.records ?? [];
  const out = [];
  for (const s of sessions) {
    const start = s.start_time ? new Date(s.start_time).getTime() : (s.timestamp ? new Date(s.timestamp).getTime() : null);
    if (!start) continue;
    const duration = s.total_timer_time ?? s.total_elapsed_time ?? 0;
    const end = start + (s.total_elapsed_time ?? duration) * 1000;
    const rawType = String(s.sport ?? data.sport?.sport ?? '');
    const rawSubType = String(s.sub_sport ?? data.sport?.sub_sport ?? '');
    const a = makeActivity({ source: 'fit', rawType, rawSubType, name: data.sport?.name ?? fileName.replace(/\.fit$/i, ''), start, duration });
    a.distance = Math.round(s.total_distance ?? 0);
    a.avgHr = s.avg_heart_rate ?? null;
    a.maxHr = s.max_heart_rate ?? null;
    a.ascent = s.total_ascent ?? null;
    if (a.sport === 'swim') {
      const recTemps = records.filter((r) => {
        const t = r.timestamp ? new Date(r.timestamp).getTime() : null;
        return t == null || (t >= start && t <= end);
      }).map((r) => r.temperature);
      const t = s.avg_temperature ?? avg(recTemps);
      a.waterTemp = t == null ? null : Math.round(t * 10) / 10;
    }
    a.rawType = rawSubType && rawSubType !== 'generic' ? `${rawType}/${rawSubType}` : rawType;
    // Dataserie (sekund for sekund), nedsamplet. Gemmes i sit eget store af importen.
    const recs = recordsFromFit(records, start - 1000, end + 1000);
    if (recs.length > 1) {
      a.stream = downsample(recs, start);
      a.stream.id = a.id;
    }
    out.push(a);
  }
  return out;
}

/** Parse én FIT-fil (ArrayBuffer/Uint8Array). */
export async function parseFitFile(buffer, fileName = '') {
  const data = await parser().parseAsync(buffer);
  return activitiesFromFitData(data, fileName);
}
