// Taps through the iPhone app on a simulated iPhone, using the steps in phone/flows. Needs a Mac with Xcode and Maestro.
//   DEVICE="iPhone 17" APP=MainLift.app node phone/run.mjs [flow …]
// A flow can be followed by a way to look at it: screens:dark, or screens:large for the largest ordinary text size.
// "noted" as the first word also shows every touch and every change of a text box, in a build with phone/lab/native in it.
// Screenshots are also printed as text, because the computer this app is written on can read logs but not download files.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { brightTop, CHECKS, records } from './checks.mjs';

const here = import.meta.dirname;
const out = resolve('phone-results');
const app = resolve(process.env.APP ?? 'MainLift.app');
const APP_ID = 'com.mainlift.workouttracker';
const model = process.env.DEVICE ?? 'iPhone 17';
const all = readdirSync(join(here, 'flows')).filter((f) => f.endsWith('.yaml') && f !== 'lab.yaml').map((f) => basename(f, '.yaml'));
const asked = process.argv.slice(2).filter((f) => f !== 'noted');
const flows = asked.length ? asked : all;
const noted = process.argv[2] === 'noted';

/** Waits until the text is really written. Otherwise a Mac forgets what is still on its way when this ends. */
const say = (text) => new Promise((done) => process.stdout.write(`${text}\n`, done));
const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', maxBuffer: 1e8 }).trim();

/** Finds the phone, or makes it when this Mac does not have that model ready. */
const phone = () => {
  const { devices } = JSON.parse(simctl('list', 'devices', 'available', '-j'));
  const found = Object.entries(devices).filter(([os]) => os.includes('iOS')).sort(([a], [b]) => b.localeCompare(a, 'en', { numeric: true })).flatMap(([, list]) => list).find((d) => d.name === model);
  return found?.udid ?? simctl('create', model, model);
};

const files = (dir, end) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(end)).map((f) => join(dir, f)).sort() : []);

const show = async (file, name = basename(file, '.png')) => {
  const small = `${file}.jpg`;
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '55', '-Z', '1000', file, '--out', small], { stdio: 'ignore' });
  await say(`SHOT ${name.replaceAll(' ', '_')}`);
  await say(readFileSync(small).toString('base64').replace(/.{4000}/g, '$&\n'));
  await say('END');
};

/** Whether anything near white is in the strip where the clock is. */
const clockShows = (png) => {
  execFileSync('sips', ['-s', 'format', 'bmp', png, '--out', `${png}.bmp`], { stdio: 'ignore' });
  return brightTop(readFileSync(`${png}.bmp`));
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
} else await say('Files has no folder on this phone yet');
// The tool counts as a keyboard with real keys, and phones then put the one on the screen away, at any moment.
for (const domain of ['com.apple.Preferences', 'com.apple.keyboard.preferences']) simctl('spawn', id, 'defaults', 'write', domain, 'AutomaticMinimizationEnabled', '-bool', 'NO');
// Without this, the first keys can go to a tip about sliding over the keys.
for (const domain of ['com.apple.Preferences', 'com.apple.keyboard.preferences']) simctl('spawn', id, 'defaults', 'write', domain, 'DidShowContinuousPathIntroduction', '-bool', 'YES');
const since = new Date();
/** The first start on a phone that was just switched on is slow for every app, and the tool that taps can give up on it. */
const firstStart = async () => {
  simctl('launch', id, APP_ID);
  await new Promise((r) => setTimeout(r, 30_000));
};
await firstStart();
const snap = async (name) => {
  const file = join(out, `${name}.png`);
  spawnSync('xcrun', ['simctl', 'io', id, 'screenshot', file]);
  if (existsSync(file)) await show(file);
};
await snap('first-start');
simctl('terminate', id, APP_ID);

// These two are about the question whether the app may send alerts. A phone asks that once, until the app is put on it again.
const ASKS = ['rest', 'refused'];

/** What a screen reader can find on the screen, to see why a step could not. */
const labels = (text) => {
  const found = [...text.matchAll(/"(?:accessibilityText|text)"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
  return [...new Set(found)].slice(0, 120).join(' | ') || `nothing. ${text.slice(0, 500)}`;
};
/** The steps that took longest, and the last ones, in seconds. */
const times = (text) => {
  try {
    const steps = JSON.parse(text).map(({ command, metadata }) => [Object.keys(command)[0], Math.round((metadata.duration ?? 0) / 1000), metadata.status]);
    const slow = steps.filter(([, s]) => s >= 10).map(([what, s]) => `${what} ${s}`).join(', ');
    return `10 s or more: ${slow || 'none'}. Last: ${steps.slice(-4).map((s) => s.join(' ')).join(', ')}`;
  } catch (e) {
    return e.message;
  }
};
const labelsNow = () => labels(spawnSync('maestro', ['--device', id, 'hierarchy'], { encoding: 'utf8', timeout: 120_000, maxBuffer: 1e8 }).stdout ?? '');

// Which addresses the app is connected to, every two seconds. It should never need any.
const calls = join(out, 'calls.txt');
const watch = spawn('sh', ['-c', `while sleep 2; do lsof -nP -a -i -c MainLift; done >> "${calls}" 2>/dev/null`], { stdio: 'ignore' });

/** The app is closed while its own settings are changed. */
const setLook = (look) => {
  spawnSync('xcrun', ['simctl', 'terminate', id, APP_ID]);
  const file = join(simctl('get_app_container', id, APP_ID, 'data'), 'Documents/SQLite/workout-logger.db');
  execFileSync('sqlite3', [file, `UPDATE records SET data = json_set(data, '$.look', '${look}') WHERE kind = 'settings'`]);
};

/** When the app was started and ended, and by whom, according to the phone. */
const lives = (from) => {
  const text = spawnSync('xcrun', ['simctl', 'spawn', id, 'log', 'show', '--style', 'compact', '--start', from.toISOString().slice(0, 19).replace('T', ' ') + '+0000', '--predicate', `(process == "runningboardd" OR process == "SpringBoard") AND eventMessage CONTAINS "${APP_ID}" AND (eventMessage CONTAINS[c] "terminat" OR eventMessage CONTAINS[c] "exited" OR eventMessage CONTAINS[c] "launch request")`], { encoding: 'utf8', timeout: 120_000, maxBuffer: 1e8 }).stdout ?? '';
  return [...new Set(text.split('\n').filter((l) => /^\d{4}-/.test(l)).map((l) => l.slice(0, 330)))].slice(-40).join('\n');
};

/** A question of the phone that nobody answered stays on the screen, even when the app is gone. */
const restart = async () => {
  spawnSync('xcrun', ['simctl', 'shutdown', id]);
  spawnSync('xcrun', ['simctl', 'boot', id]);
  simctl('bootstatus', id, '-b');
  await firstStart();
  spawnSync('xcrun', ['simctl', 'terminate', id, APP_ID]);
};

let bad = 0;
/** One try at a flow. What goes wrong is always printed, but in the first try it does not count yet. */
const attempt = async (name, last) => {
  const [flow, way] = name.split(':');
  const start = Date.now();
  if (way === 'dark') setLook('dark');
  if (way === 'large') simctl('ui', id, 'content_size', 'extra-extra-extra-large');
  const fresh = () => {
    simctl('uninstall', id, APP_ID);
    simctl('install', id, app);
  };
  if (ASKS.includes(flow)) fresh();
  // Maestro puts the pictures it takes with its own notes.
  const shots = join(out, 'debug', name.replace(':', '-'));
  rmSync(shots, { recursive: true, force: true });
  mkdirSync(shots, { recursive: true });
  const go = () => spawnSync('maestro', ['--device', id, 'test', '--debug-output', shots, '--flatten-debug-output', '-e', `CASE=${way ?? ''}`, join(here, 'flows', `${flow}.yaml`)], { cwd: shots, encoding: 'utf8', timeout: 900_000, maxBuffer: 1e8 });
  let run = go();
  // A step that fails says so. Without that, the tool itself stopped, which says nothing about the app.
  if (run.status !== 0 && !/FAILED/.test(run.stdout)) {
    const notes = files(shots, 'maestro.log').map((f) => readFileSync(f, 'utf8').slice(-2500)).join('\n');
    await say(`The tool stopped during ${flow} (${run.status}, ${run.signal}), so it runs once more. It said:\n${`${run.stdout}\n${run.stderr}\n${run.error ?? ''}`.slice(-1500)}\nIts notes:\n${notes}`);
    await snap(`${flow}-stopped`);
    if (ASKS.includes(flow)) {
      await restart();
      fresh();
    }
    run = go();
  }
  const ok = run.status === 0;
  if (!ok && last) bad++;
  await say(`${ok ? 'ok  ' : last ? 'FAIL' : 'again'} ${name} on ${model}, ${Math.round((Date.now() - start) / 1000)} s`);
  if (flow === 'lab' || noted) {
    await say([...new Set(files(shots, 'maestro.log').flatMap((f) => readFileSync(f, 'utf8').split('\n').filter((l) => /JsConsole: LAB/.test(l))))].map((l) => `ok   ${l.replace(/ \[.*JsConsole:/, '')}`).join('\n'));
    const seen = spawnSync('xcrun', ['simctl', 'spawn', id, 'log', 'show', '--style', 'compact', '--start', new Date(start).toISOString().slice(0, 19).replace('T', ' ') + '+0000', '--predicate', 'eventMessage BEGINSWITH "LABN"'], { encoding: 'utf8', timeout: 120_000, maxBuffer: 1e8 }).stdout ?? '';
    const notes = seen.split('\n').flatMap((l) => l.match(/LABN .*/)?.[0] ?? []);
    await say(notes.join('\n'));
    // Text that is written again during typing can swallow the next key.
    const again = notes.filter((l) => l.endsWith('while typing')).length;
    if (again) bad++;
    await say(`${!notes.length || again ? 'FAIL' : 'ok  '} ${name}: ${notes.length} notes, text written ${again} times during typing`);
    if (!notes.length) bad++;
  }
  if (!ok) await say(`${run.stdout}\n${run.stderr}\n${run.error ?? ''}`.slice(-6000));
  if (ok && CHECKS[flow]) {
    try {
      const data = simctl('get_app_container', id, APP_ID, 'data');
      for (const [what, good, extra = ''] of CHECKS[flow](records(data), data)) {
        if (!good) bad++;
        await say(`${good ? 'ok  ' : 'FAIL'} ${flow}: ${what}${good ? '' : ` ${extra}`}`);
      }
    } catch (e) {
      bad++;
      await say(`FAIL ${flow}: ${e.message}`);
    }
  }
  for (const f of files(shots, '.png').filter((f) => !/^(step|screenshot)-/.test(basename(f)))) await show(f, `${name.replace(':', '-')}-${basename(f, '.png')}`);
  // One lost tap can be a slow Mac. More than that is the app.
  const again = files(shots, '.png').filter((f) => basename(f).startsWith('again-')).length;
  if (again > 1) bad++;
  if (again || flow === 'done') await say(`${again > 1 ? 'FAIL' : 'ok  '} ${flow}: Done had to be tapped again ${again} times`);
  if (!ok) {
    await snap(`${name.replace(':', '-')}-failed`);
    await say(`On the screen: ${labelsNow()}`);
    // The tool takes a picture when a step fails. That can differ from what is there a moment later.
    for (const f of files(shots, '.png').filter((f) => basename(f).startsWith('screenshot-')).slice(-1)) await show(f, `${name.replace(':', '-')}-then`);
    for (const f of files(shots, '.json').filter((f) => basename(f).startsWith('commands'))) await say(`Times: ${times(readFileSync(f, 'utf8'))}`);
    // Where it tapped, to tell a tap that missed from one the app did not answer.
    for (const f of files(shots, 'maestro.log')) await say(`Taps:\n${readFileSync(f, 'utf8').split('\n').filter((x) => /tapp?(ing|ed)? .*\d+\s*,\s*\d+/i.test(x)).slice(-10).map((x) => x.slice(0, 250)).join('\n')}`);
    await say(`Busiest programs:\n${spawnSync('ps', ['-Aro', '%cpu,comm'], { encoding: 'utf8' }).stdout.split('\n').slice(0, 9).join('\n')}`);
  }
  if (!ok || flow === 'rest') await say(`Starts and ends of the app:\n${lives(new Date(start))}`);
  if (!ok && ASKS.includes(flow)) await restart();
  // The clock has to stand out from the page, whatever look the phone itself is set to.
  const home = join(shots, 'home.png');
  if (flow === 'start' && existsSync(home)) {
    const good = clockShows(home);
    if (!good) bad++;
    await say(`${good ? 'ok  ' : 'FAIL'} start: the clock can be read`);
  }
  if (way === 'large') simctl('ui', id, 'content_size', 'large');
  return ok;
};

// Free Macs can be so slow that one look at the screen takes 40 seconds, and a step then gives up on something that is there.
for (const name of flows) if (!(await attempt(name, false))) await attempt(name, true);

watch.kill();
const used = existsSync(calls) ? [...new Set(readFileSync(calls, 'utf8').split('\n').filter((l) => l.startsWith('MainLift')))] : [];
if (used.length) bad++;
await say(used.length ? `FAIL the app used the network\n${used.slice(0, 20).join('\n')}` : 'ok   the app never used the network');

const crashes = files(join(homedir(), 'Library/Logs/DiagnosticReports'), '.ips').filter((f) => basename(f).startsWith('MainLift'));
if (crashes.length) {
  bad++;
  await say(`FAIL the app crashed ${crashes.length} times\n${readFileSync(crashes[0], 'utf8').slice(0, 6000)}`);
} else await say('ok   no crashes');

const errors = simctl('spawn', id, 'log', 'show', '--style', 'compact', '--start', since.toISOString().slice(0, 19).replace('T', ' ') + '+0000', '--predicate', 'process == "MainLift" AND (subsystem BEGINSWITH "com.facebook.react" OR subsystem BEGINSWITH "dev.expo") AND messageType >= 16').split('\n').slice(1);
await say(errors.length ? `Messages from the app:\n${[...new Set(errors)].slice(0, 40).join('\n')}` : 'ok   no error messages');
process.exitCode = bad ? 1 : 0;
