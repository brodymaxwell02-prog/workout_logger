// Turns the exported app in dist/ into the finished website in site/:
//   site/app/     the app, with its offline worker and licenses
//   site/mockup/  the clickable mockup, unchanged
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { licensesOf, packagesIn } from '../licenses.mjs';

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

// The source maps say which packages ended up in the app, so credit those, then drop the maps.
const packages = [];
for (const file of walk(app)) {
  if (file.endsWith('.map')) {
    packages.push(...packagesIn(file));
    rmSync(file);
  } else if (file.endsWith('.js')) {
    writeFileSync(file, readFileSync(file, 'utf8').replace(/\n\/\/# source(Mapping|)URL=.*$/gm, ''));
  }
}
const licenses = licensesOf(packages);
writeFileSync(join(app, 'licenses.txt'), licenses.map((l) => l.join('\n\n')).join(`\n\n${'-'.repeat(60)}\n\n`) + '\n');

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
console.log(`site/ is ready: ${Object.keys(files).length} app files, ${(size / 1e6).toFixed(1)} MB, ${licenses.length} licenses, version ${version}`);
