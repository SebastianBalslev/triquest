// --set: prøv ændringer i config uden at rette filerne. Config-modulerne omskrives i hukommelsen, når de indlæses.
//
// Syntaks:  fil.EKSPORT=værdi          fx gear.GEAR_CAP=0.25 (en konstant)
//           fil.EKSPORT.nøgle=værdi    fx economy.ECONOMY.goldPerPoint=0.15
//           fil.nøgle=værdi            fx economy.goldPerPoint=0.15 (nøglen findes i et eksporteret objekt)
// Værdien læses som JSON (tal, true/false, lister, objekter) – ellers som tekst.

/** Fortolk "--set"-værdier til { fil: [{ path: [...], value }] }. */
export function parseSets(list = []) {
  const out = {};
  for (const item of list) {
    const eq = item.indexOf('=');
    if (eq < 1) throw new Error(`Ugyldig --set "${item}" – brug fil.nøgle=værdi`);
    const key = item.slice(0, eq).trim();
    const raw = item.slice(eq + 1).trim();
    let value;
    try { value = JSON.parse(raw); } catch { value = raw; }
    const [file, ...path] = key.split('.');
    if (!file || !path.length) throw new Error(`Ugyldig --set "${item}" – brug fil.nøgle=værdi`);
    (out[file] ??= []).push({ path, value });
  }
  return out;
}

/** Omskriv en config-fils kildekode, så ændringerne gælder. Kaster en fejl, hvis nøglen ikke findes. */
export function transformSource(source, file, sets) {
  let src = source;
  const exportsConst = [...src.matchAll(/export const (\w+)\s*=/g)].map((m) => m[1]);
  const tail = [];
  for (const { path, value } of sets) {
    const v = JSON.stringify(value);
    const [head, ...rest] = path;
    if (exportsConst.includes(head)) {
      if (!rest.length) {
        src = src.replace(new RegExp(`export const ${head}(\\s*=)`), `export let ${head}$1`);
        tail.push(`${head} = ${v};`);
      } else {
        tail.push(`{ let o = ${head}; for (const k of ${JSON.stringify(rest.slice(0, -1))}) { if (o?.[k] == null) throw new Error('Ukendt indstilling: ${file}.${path.join('.')}'); o = o[k]; } if (!(${JSON.stringify(rest.at(-1))} in o)) throw new Error('Ukendt indstilling: ${file}.${path.join('.')}'); o[${JSON.stringify(rest.at(-1))}] = ${v}; }`);
      }
    } else {
      // Nøglen ligger i et af filens eksporterede objekter.
      tail.push(`{ const o = [${exportsConst.join(', ')}].find((x) => x && typeof x === 'object' && !Array.isArray(x) && ${JSON.stringify(head)} in x); if (!o) throw new Error('Ukendt indstilling: ${file}.${path.join('.')}'); let t = o; const p = ${JSON.stringify(path)}; for (const k of p.slice(0, -1)) t = t[k]; t[p.at(-1)] = ${v}; }`);
    }
  }
  return `${src}\n// --set (balance-script)\n${tail.join('\n')}\n`;
}
