// Opdaterer fillisten og versionen i sw.js ud fra de faktiske filer: `npm run sw`.
// Versionen er en hash af filernes indhold, så en ny deploy altid giver en ny cache.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const include = ['index.html', 'styles.css', 'manifest.webmanifest', 'icons', 'src', 'vendor'];

async function walk(p) {
  const full = join(root, p);
  try {
    const entries = await readdir(full, { withFileTypes: true });
    return (await Promise.all(entries.map((e) => walk(join(p, e.name))))).flat();
  } catch {
    return [p];
  }
}

const files = (await Promise.all(include.map(walk))).flat().filter((f) => !f.endsWith('.LICENSE')).map((f) => relative(root, join(root, f))).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(await readFile(join(root, f)));
const version = `triquest-${hash.digest('hex').slice(0, 10)}`;

const swPath = join(root, 'sw.js');
let sw = await readFile(swPath, 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`);
sw = sw.replace(/const ASSETS = \[[\s\S]*?\];/, `const ASSETS = [\n  './',\n${files.map((f) => `  './${f}',`).join('\n')}\n];`);
await writeFile(swPath, sw);
console.log(`sw.js opdateret: ${files.length} filer, version ${version}`);
