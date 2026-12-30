// Runs every browser test at the same time. BROWSER=webkit uses Safari's engine instead of Chrome's.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const names = process.argv[2] ? process.argv.slice(2) : ['settings', 'data', 'screens', 'offline', 'close', 'library', 'routines', 'workout', 'gym', 'progress', 'history', 'meals', 'polish'];
const began = Date.now();
const codes = await Promise.all(
  names.map((n) => new Promise((done) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL(`${n}.mjs`, import.meta.url))]);
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const limit = setTimeout(() => { out += `FAIL ${n}: took too long\n`; child.kill('SIGKILL'); }, 180_000);
    child.on('exit', (code) => { clearTimeout(limit); process.stdout.write(`${out}     ${n} took ${Math.round((Date.now() - began) / 1000)} s\n`); done(code ?? 1); });
  })),
);
process.exit(codes.some(Boolean) ? 1 : 0);
