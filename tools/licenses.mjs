// Collects the licenses of everything by others that is in the app.
//   npm run licenses   writes assets/data/licenses.json for the iPhone app. The website gets its list in tools/web.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const name = (path) => {
  const parts = path.split('/');
  return parts[0].startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
};

/** The folders of the packages a source map mentions. The map says exactly what ended up in the app. */
export const packagesIn = (file) => {
  const map = JSON.parse(readFileSync(file, 'utf8'));
  const sources = [map, ...(map.sections ?? []).map((s) => s.map)].flatMap((m) => m.sources ?? []);
  return sources.flatMap((source) => {
    const at = source.lastIndexOf('node_modules/');
    return at < 0 ? [] : [(source.slice(0, at + 13) + name(source.slice(at + 13))).replace(/^\//, '')];
  });
};

/** The name and license text of each package, in order, starting with the font. */
export const licensesOf = (packages) => {
  const all = new Map();
  for (const rel of new Set(packages)) {
    const dir = join(root, rel);
    if (!existsSync(join(dir, 'package.json'))) throw new Error(`Cannot find ${rel} to read its license.`);
    const { name, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
    all.set(name, `License: ${license}\n\n${file ? readFileSync(join(dir, file), 'utf8').trim() : ''}`.trim());
  }
  if (all.size < 5) throw new Error('No packages found, so the license list would be empty.');
  return [['Archivo font', readFileSync(join(root, 'assets/fonts/OFL.txt'), 'utf8').trim()], ...[...all].sort(([a], [b]) => a.localeCompare(b))];
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const expo = (...args) => execFileSync('npx', args, { cwd: root, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] });
  const out = join(root, 'build/licenses');
  expo('expo', 'export', '-p', 'ios', '--source-maps', '--no-bytecode', '--output-dir', out);
  const js = readdirSync(out, { recursive: true }).filter((f) => f.endsWith('.map')).flatMap((f) => packagesIn(join(out, f)));
  // Parts written for iPhones, which the JavaScript does not mention. The ones in modules/ are our own.
  const modules = Object.values(JSON.parse(expo('expo-modules-autolinking', 'search', '--platform', 'apple', '--json'))).map((m) => m.path);
  const native = Object.values(JSON.parse(expo('expo-modules-autolinking', 'react-native-config', '--platform', 'ios', '--json')).dependencies).map((m) => m.root);
  const list = licensesOf([...js, ...[...modules, ...native].map((dir) => relative(root, dir)).filter((dir) => dir.includes('node_modules'))]);
  // Parts those bring along, which are not packages.
  const dir = join(root, 'tools/licenses');
  for (const f of readdirSync(dir).sort()) list.push([f.replace('.txt', ''), readFileSync(join(dir, f), 'utf8').trim()]);
  writeFileSync(join(root, 'assets/data/licenses.json'), `${JSON.stringify(list, null, 1)}\n`);
  console.log(`${list.length} licenses for the iPhone app`);
}
