// Taps through the iPhone app on a simulated iPhone, using the steps in phone/flows. Needs a Mac with Xcode and Maestro.
//   DEVICE="iPhone 17" APP=MainLift.app node phone/run.mjs [flow …]
// Screenshots are also printed as text, because the computer this app is written on can read logs but not download files.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { CHECKS, records } from './checks.mjs';

const here = import.meta.dirname;
const out = resolve('phone-results');
const app = resolve(process.env.APP ?? 'MainLift.app');
const model = process.env.DEVICE ?? 'iPhone 17';
const all = readdirSync(join(here, 'flows')).filter((f) => f.endsWith('.yaml')).map((f) => basename(f, '.yaml'));
const flows = process.argv.length > 2 ? process.argv.slice(2) : all;

const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', maxBuffer: 1e8 }).trim();

/** Finds the phone, or makes it when this Mac does not have that model ready. */
const phone = () => {
  const { devices } = JSON.parse(simctl('list', 'devices', 'available', '-j'));
  const found = Object.entries(devices).filter(([os]) => os.includes('iOS')).sort(([a], [b]) => b.localeCompare(a, 'en', { numeric: true })).flatMap(([, list]) => list).find((d) => d.name === model);
  return found?.udid ?? simctl('create', model, model);
};

const files = (dir, end) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(end)).map((f) => join(dir, f)).sort() : []);

const show = (file) => {
  const small = `${file}.jpg`;
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '55', '-Z', '1000', file, '--out', small], { stdio: 'ignore' });
  console.log(`SHOT ${basename(file, '.png').replaceAll(' ', '_')}`);
  console.log(readFileSync(small).toString('base64').replace(/.{4000}/g, '$&\n'));
  console.log('END');
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const id = phone();
spawnSync('xcrun', ['simctl', 'boot', id]);
simctl('bootstatus', id, '-b');
simctl('install', id, app);
// A photo that knows where it was taken, and a backup from the website, waiting in Files.
simctl('addmedia', id, join(here, '../e2e/fixtures/photo-with-location.jpg'));
const shared = simctl('get_app_container', id, 'com.apple.DocumentsApp', 'groups').split('\n').map((l) => l.split('\t')).find(([group]) => group.includes('FileProvider.LocalStorage'))?.[1];
if (shared) {
  mkdirSync(join(shared, 'File Provider Storage'), { recursive: true });
  copyFileSync(join(here, 'fixtures/backup.json'), join(shared, 'File Provider Storage/mainlift-from-web.json'));
} else console.log('Files has no folder on this phone yet');
const since = new Date();

let bad = 0;
for (const flow of flows) {
  const start = Date.now();
  const shots = join(out, flow);
  mkdirSync(shots, { recursive: true });
  const run = spawnSync('maestro', ['--device', id, 'test', '--debug-output', join(out, 'debug', flow), '--flatten-debug-output', join(here, 'flows', `${flow}.yaml`)], { cwd: shots, encoding: 'utf8', timeout: 600_000, maxBuffer: 1e8 });
  const ok = run.status === 0;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${flow} on ${model}, ${Math.round((Date.now() - start) / 1000)} s`);
  if (!ok) console.log(`${run.stdout}\n${run.stderr}\n${run.error ?? ''}`.slice(-6000));
  if (ok && CHECKS[flow]) {
    try {
      const data = simctl('get_app_container', id, 'com.mainlift.workouttracker', 'data');
      for (const [what, good, extra = ''] of CHECKS[flow](records(data), data)) {
        if (!good) bad++;
        console.log(`${good ? 'ok  ' : 'FAIL'} ${flow}: ${what}${good ? '' : ` ${extra}`}`);
      }
    } catch (e) {
      bad++;
      console.log(`FAIL ${flow}: ${e.message}`);
    }
  }
  for (const f of files(shots, '.png')) show(f);
  if (!ok) for (const f of files(join(out, 'debug', flow), '.png').slice(-1)) show(f);
}

const crashes = files(join(homedir(), 'Library/Logs/DiagnosticReports'), '.ips').filter((f) => basename(f).startsWith('MainLift'));
if (crashes.length) {
  bad++;
  console.log(`FAIL the app crashed ${crashes.length} times\n${readFileSync(crashes[0], 'utf8').slice(0, 6000)}`);
} else console.log('ok   no crashes');

const errors = simctl('spawn', id, 'log', 'show', '--style', 'compact', '--start', since.toISOString().slice(0, 19).replace('T', ' ') + '+0000', '--predicate', 'process == "MainLift" AND (subsystem BEGINSWITH "com.facebook.react" OR subsystem BEGINSWITH "dev.expo") AND messageType >= 16').split('\n').slice(1);
console.log(errors.length ? `Messages from the app:\n${[...new Set(errors)].slice(0, 40).join('\n')}` : 'ok   no error messages');
process.exit(bad ? 1 : 0);
