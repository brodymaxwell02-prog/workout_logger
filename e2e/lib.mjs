import { readFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as playwright from 'playwright';

const site = fileURLToPath(new URL('../site', import.meta.url));
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

/** Serves site/ the way GitHub Pages does. `edit` can change a file on its way out. */
export const serve = async () => {
  const s = { edit: null, down: false };
  const server = createServer((req, res) => {
    if (s.down) return void req.socket.destroy();
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/workout_logger/, '');
    const file = [path, `${path}.html`, join(path, 'index.html')].map((p) => join(site, p)).find((p) => existsSync(p) && statSync(p).isFile());
    const send = file ?? join(site, '404.html');
    let body = readFileSync(send);
    if (s.edit) body = s.edit(send, body) ?? body;
    res.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(send)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  s.origin = `http://127.0.0.1:${server.address().port}`;
  s.app = `${s.origin}/workout_logger/app`;
  s.close = () => { server.closeAllConnections(); server.close(); };
  return s;
};

/** Runs one test file and reports every check. */
export const run = async (name, body) => {
  const engine = process.env.BROWSER ?? 'chromium';
  const server = await serve();
  const browser = await playwright[engine].launch();
  const problems = [];
  let bad = 0;
  const ok = (what, pass, extra = '') => {
    if (!pass) bad++;
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${what}${pass ? '' : ` ${extra}`}`);
  };
  /** A phone that starts empty. Errors and requests to other sites are collected. */
  const phone = async (options = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', locale: 'en-US', ...options });
    ctx.setDefaultTimeout(8000);
    ctx.on('page', (page) => {
      page.on('pageerror', (e) => problems.push(`error: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && !(server.down || m.text().includes('404')) && problems.push(`console: ${m.text()}`));
    });
    ctx.on('request', (r) => /^http/.test(r.url()) && !r.url().startsWith(server.origin) && problems.push(`outside request: ${r.url()}`));
    return ctx;
  };
  const checkAxe = async (page) => {
    await page.evaluate(axe);
    const { violations } = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
    return violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.html.slice(0, 160)).join(' | ')}`).join('\n     ');
  };
  try {
    await body({ server, phone, ok, checkAxe, engine });
  } catch (e) {
    ok('ran to the end', false, e.stack);
  }
  ok('no errors and no requests to other sites', problems.length === 0, [...new Set(problems)].join('\n     '));
  await browser.close();
  server.close();
  process.exit(bad ? 1 : 0);
};

export const title = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor();
/** Everything in the app's database, read directly. */
export const records = (page) =>
  page.evaluate(() => new Promise((res, rej) => {
    const open = indexedDB.open('workout-logger');
    open.onerror = () => rej(open.error);
    open.onsuccess = () => {
      const all = open.result.transaction('records').objectStore('records').getAll();
      all.onsuccess = () => { open.result.close(); res(all.result); };
    };
  }));
