// Turns the exported app in dist/ into the finished website in site/:
//   site/app/     the app, with its offline worker and licenses
//   site/mockup/  the clickable mockup, unchanged
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const site = join(root, 'site');
const app = join(site, 'app');
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(join(dir, f.name)) : [join(dir, f.name)]));

rmSync(site, { recursive: true, force: true });
mkdirSync(site);
for (const f of ['index.html', 'preview.png', '.nojekyll', 'mockup']) cpSync(join(root, 'docs', f), join(site, f), { recursive: true });
cpSync(join(root, 'dist'), app, { recursive: true });

if (!readFileSync(join(app, 'index.html'), 'utf8').includes('/_expo/static/js/')) throw new Error('The pages do not load the app.');

// Expo also writes pages for its own folder names, which nobody visits.
rmSync(join(app, '(tabs)'), { recursive: true, force: true });
for (const f of ['(tabs).html', 'legal/[page].html', 'metadata.json']) rmSync(join(app, f), { force: true });

// The source maps say exactly which packages ended up in the app, so credit those, then drop the maps.
const packages = new Set();
for (const file of walk(app)) {
  if (file.endsWith('.map')) {
    const map = JSON.parse(readFileSync(file, 'utf8'));
    const sources = [map, ...(map.sections ?? []).map((s) => s.map)].flatMap((m) => m.sources ?? []);
    for (const source of sources) {
      const at = source.lastIndexOf('node_modules/');
      if (at < 0) continue;
      const parts = source.slice(at + 13).split('/');
      packages.add(source.slice(0, at + 13) + (parts[0].startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]));
    }
    rmSync(file);
  } else if (file.endsWith('.js')) {
    writeFileSync(file, readFileSync(file, 'utf8').replace(/\n\/\/# source(Mapping|)URL=.*$/gm, ''));
  }
}
if (packages.size < 5) throw new Error('No source maps found, so the license list would be empty.');
const licenses = new Map();
for (const rel of packages) {
  const dir = join(root, rel);
  if (!existsSync(join(dir, 'package.json'))) throw new Error(`Cannot find ${rel} to read its license.`);
  const { name, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
  licenses.set(name, `${name}\nLicense: ${license}\n\n${file ? readFileSync(join(dir, file), 'utf8').trim() : ''}`.trim());
}
const font = `Archivo font\n\n${readFileSync(join(root, 'assets/fonts/OFL.txt'), 'utf8').trim()}`;
const list = [...licenses].sort(([a], [b]) => a.localeCompare(b)).map(([, text]) => text);
writeFileSync(join(app, 'licenses.txt'), [font, ...list].join(`\n\n${'-'.repeat(60)}\n\n`) + '\n');

const files = Object.fromEntries(
  walk(app).sort().map((f) => [relative(app, f), createHash('sha256').update(readFileSync(f)).digest('hex')]),
);
const worker = readFileSync(join(root, 'tools/web/sw.template.js'), 'utf8');
const version = createHash('sha256').update(JSON.stringify(files) + worker).digest('hex').slice(0, 12);
writeFileSync(
  join(app, 'sw.js'),
  worker.replace('__FILES__', () => JSON.stringify(files)).replace('__VERSION__', version).replace('__BASE__', '/workout_logger/app/'),
);
// GitHub Pages shows this for any address that does not exist.
cpSync(join(app, '+not-found.html'), join(site, '404.html'));

const size = walk(app).reduce((n, f) => n + readFileSync(f).length, 0);
console.log(`site/ is ready: ${Object.keys(files).length} app files, ${(size / 1e6).toFixed(1)} MB, ${licenses.size} packages credited, version ${version}`);
