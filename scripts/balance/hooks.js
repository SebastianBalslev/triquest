// Node-indlæsningskrog: anvender --set på src/config/*.js (læst fra miljøvariablen BALANCE_SET).
import { transformSource } from './overrides.js';

const sets = JSON.parse(process.env.BALANCE_SET || '{}');

export async function load(url, context, nextLoad) {
  const m = url.match(/\/src\/config\/([\w-]+)\.js$/);
  const result = await nextLoad(url, context);
  if (!m || !sets[m[1]]) return result;
  const source = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString('utf8');
  return { ...result, format: 'module', source: transformSource(source, m[1], sets[m[1]]), shortCircuit: true };
}
