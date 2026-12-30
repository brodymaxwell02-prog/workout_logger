// Runs the browser tests side by side, but only as many as the computer can carry, or slow ones run into their time limits. BROWSER=webkit uses Safari's engine instead of Chrome's.
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const all = process.argv[2] ? process.argv.slice(2) : ['screens', 'offline', 'meals', 'workout', 'gym', 'close', 'polish', 'data', 'progress', 'history', 'library', 'routines', 'settings'];
// SHARD=1/2 runs every second test, so two computers can share the work.
const [shard, shards] = (process.env.SHARD ?? '1/1').split('/').map(Number);
const names = all.filter((_, i) => i % shards === shard - 1);
const began = Date.now();
const codes = [];
const waiting = [...names];
const one = (n) => new Promise((done) => {
  const started = Date.now();
  const child = spawn(process.execPath, [fileURLToPath(new URL(`${n}.mjs`, import.meta.url))]);
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  const limit = setTimeout(() => { out += `FAIL ${n}: took too long\n`; child.kill('SIGKILL'); }, 180_000);
  child.on('exit', (code) => { clearTimeout(limit); process.stdout.write(`${out}     ${n} took ${Math.round((Date.now() - started) / 1000)} s\n`); done(code ?? 1); });
});
// The longest ones come first, so they do not end up alone at the end.
const lane = async () => { while (waiting.length) codes.push(await one(waiting.shift())); };
await Promise.all(Array.from({ length: Math.min(names.length, Math.max(3, Math.round(cpus().length * 1.5))) }, lane));
console.log(`     all took ${Math.round((Date.now() - began) / 1000)} s`);
process.exit(codes.some(Boolean) ? 1 : 0);
