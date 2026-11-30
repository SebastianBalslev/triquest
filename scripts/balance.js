#!/usr/bin/env node
// Balance-script: simulerer spillertyper gennem et helt år med den rigtige motor og viser, om økonomi,
// progression og oplåsninger holder. Se README ("Balance-scriptet").
//
//   npm run balance                                   alle profiler × strategier
//   npm run balance -- --profile=motionist --policy=greedy --seed=1 --weeks=52
//   npm run balance -- --set economy.goldPerPoint=0.15 --set gear.GEAR_CAP=0.25
//   npm run balance -- --compare --set economy.goldPerPoint=0.15   (standard mod ændret, side om side)
//   npm run balance -- --save=balance-report/foer.json             (gem resultatet, fx før en kodeændring)
//   npm run balance -- --compare-with=balance-report/foer.json     (gemt kørsel = A, nuværende kode = B)
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, cpus } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROFILES } from './balance/athletes.js';
import { POLICIES } from './balance/policies.js';
import { parseSets } from './balance/overrides.js';
import { evaluate } from './balance/targets.js';
import { writeReport, writeCsv, terminalSummary } from './balance/report.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

export function parseArgs(argv) {
  const o = { sets: [], setsB: [], compare: false, save: null, compareWith: null, seed: 1, weeks: 52, profiles: null, policies: null, out: join(root, 'balance-report') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = (name) => (a.includes('=') ? a.slice(a.indexOf('=') + 1) : argv[++i]);
    if (a.startsWith('--profile')) o.profiles = val().split(',');
    else if (a.startsWith('--policy')) o.policies = val().split(',');
    else if (a.startsWith('--seed')) o.seed = Number(val());
    else if (a.startsWith('--weeks')) o.weeks = Number(val());
    else if (a.startsWith('--setB') || a.startsWith('--set-b')) o.setsB.push(val());
    else if (a.startsWith('--set')) o.sets.push(val());
    else if (a === '--compare') o.compare = true;
    else if (a.startsWith('--compare-with')) o.compareWith = val();
    else if (a.startsWith('--save')) o.save = val();
    else if (a.startsWith('--out')) o.out = val();
    else if (a === '--help' || a === '-h') o.help = true;
    else throw new Error(`Ukendt argument: ${a}`);
  }
  return o;
}

/** Kør jobs i separate processer (parallelt) med en bestemt opsætning. */
async function runSetup(jobs, sets, tmp, tag) {
  const env = { ...process.env, BALANCE_SET: JSON.stringify(parseSets(sets)) };
  const limit = Math.max(1, Math.min(cpus().length, 6));
  const results = [];
  let next = 0;
  let config = null;
  const runOne = (job, i) => new Promise((resolve, reject) => {
    const file = join(tmp, `${tag}-${i}.json`);
    const child = spawn(process.execPath, ['--import', join(here, 'balance/loader.js'), join(here, 'balance/worker.js'), JSON.stringify([job]), file], { env, stdio: ['ignore', 'inherit', 'inherit'] });
    child.on('exit', (code) => {
      if (code !== 0) return reject(new Error(`Simuleringen fejlede (${job.profile}/${job.policy})`));
      const data = JSON.parse(readFileSync(file, 'utf8'));
      config = data.config;
      results[i] = data.runs[0];
      resolve();
    });
  });
  await Promise.all(Array.from({ length: limit }, async () => { while (next < jobs.length) { const i = next++; await runOne(jobs[i], i); } }));
  return { runs: results, config };
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n')); return; }
  parseSets(o.sets); parseSets(o.setsB); // valider tidligt
  const profiles = o.profiles ?? PROFILES.map((p) => p.id);
  const policies = o.policies ?? Object.keys(POLICIES);
  for (const p of profiles) if (!PROFILES.some((x) => x.id === p)) throw new Error(`Ukendt profil: ${p} (vælg mellem ${PROFILES.map((x) => x.id).join(', ')})`);
  for (const p of policies) if (!POLICIES[p]) throw new Error(`Ukendt strategi: ${p} (vælg mellem ${Object.keys(POLICIES).join(', ')})`);
  const jobs = profiles.flatMap((profile) => policies.map((policy) => ({ profile, policy, seed: o.seed, weeks: o.weeks })));
  const tmp = mkdtempSync(join(tmpdir(), 'triquest-balance-'));
  const t0 = Date.now();
  console.log(`Simulerer ${jobs.length} ${jobs.length === 1 ? "kørsel" : "kørsler"} × ${o.weeks} uger${o.compare ? ' (to opsætninger)' : ''} …`);
  try {
    // Ved --compare: A = standard (eller --setB), B = med --set.
    const setups = o.compare
      ? [{ id: 'A', name: o.setsB.length ? o.setsB.join(', ') : 'Standard', sets: o.setsB }, { id: 'B', name: o.sets.length ? o.sets.join(', ') : 'Standard', sets: o.sets }]
      : [{ id: 'A', name: o.sets.length ? o.sets.join(', ') : 'Standard', sets: o.sets }];
    for (const s of setups) {
      const r = await runSetup(jobs, s.sets, tmp, s.id);
      s.runs = r.runs; s.config = r.config;
      s.warnings = evaluate(s.runs);
    }
    if (o.save) {
      mkdirSync(dirname(o.save), { recursive: true });
      writeFileSync(o.save, JSON.stringify({ savedAt: new Date().toISOString(), setup: { name: setups.at(-1).name, config: setups.at(-1).config, runs: setups.at(-1).runs } }));
      console.log(`Gemt: ${o.save}`);
    }
    if (o.compareWith) {
      // Gemt kørsel (fx før en kodeændring) som A; advarslerne regnes med de nuværende regler.
      const saved = JSON.parse(readFileSync(o.compareWith, 'utf8')).setup;
      const keep = new Set(jobs.map((j) => `${j.profile}|${j.policy}`));
      const runs = saved.runs.filter((r) => keep.has(`${r.profile}|${r.policy}`));
      setups.unshift({ id: 'A', name: `Før (${o.compareWith.split('/').pop()})`, config: saved.config, runs, warnings: evaluate(runs) });
      setups[1].id = 'B'; setups[1].name = `Efter (${setups[1].name})`;
    }
    mkdirSync(join(o.out, 'csv'), { recursive: true });
    for (const s of setups) for (const run of s.runs) writeCsv(join(o.out, 'csv', `${s.id}-${run.profile}-${run.policy}-seed${run.seed}.csv`), run);
    const file = join(o.out, 'index.html');
    writeFileSync(file, writeReport(setups, { seed: o.seed, weeks: o.weeks }));
    console.log(terminalSummary(setups));
    console.log(`\nRapport: ${file}\nCSV: ${join(o.out, 'csv')}\n(${((Date.now() - t0) / 1000).toFixed(0)} sek.)`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(`Fejl: ${e.message}`); process.exit(1); });
}
