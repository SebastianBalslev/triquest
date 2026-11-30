// Kører simuleringer i en separat proces (så --set kan gælde for netop denne opsætning).
// Bruges af scripts/balance.js: node --import ./loader.js worker.js <jobs-json> <ud-fil>
import { writeFileSync } from 'node:fs';

const [jobsJson, outFile] = process.argv.slice(2);
try {
  const { simulate } = await import('./simulate.js');
  const { GEAR_CAP } = await import('../../src/config/gear.js');
  const { ECONOMY } = await import('../../src/config/economy.js');
  const runs = JSON.parse(jobsJson).map((j) => simulate(j));
  writeFileSync(outFile, JSON.stringify({ runs, config: { GEAR_CAP, goldPerPoint: ECONOMY.goldPerPoint } }));
} catch (e) {
  console.error(`Fejl: ${e.message}`);
  process.exit(1);
}
