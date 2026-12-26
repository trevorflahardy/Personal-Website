// Captures the built site for visual review: screenshots of every page in both
// themes and two sizes, plus recordings of the intro and of each page.
//
//   bun run build && node .github/scripts/capture.cjs [output folder] [/route ...]
//
// Writes visual-preview.html, which holds every image and recording, and summary.md.
// Exits with 1 when a page throws an error or one of the site's files is missing.
// Playwright must be resolvable, through NODE_PATH if it isn't installed here.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [outArg = 'visual-preview', ...onlyRoutes] = process.argv.slice(2);
const OUT = path.resolve(outArg);
const PORT = 4173;
const ORIGIN = `http://localhost:${PORT}`;

// CI has no GPU, so 3D that turns itself off on slow machines has to be forced
// on here. Add the switch for a new 3D feature to this list.
const QUERY = '?glass=webgl';

// Pages with a parameter in their path can't be read from the router.
const EXTRA_ROUTES = ['/not-a-page'];

const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
};
const THEMES = ['light', 'dark'];
const MAX_SCREENS = 30;

const problems = new Map(); // text -> { fatal, routes }
const gallery = new Map(); // route -> [{ group, label, type, data }]
const cutShort = new Set();

function readRoutes() {
  const source = fs.readFileSync('src/router.ts', 'utf8');
  const paths = [...source.matchAll(/\bpath:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  return [...new Set(paths.filter((p) => !p.includes(':'))), ...EXTRA_ROUTES];
}

function report(route, text, fatal) {
  const line = text.split('\n')[0].slice(0, 300);
  const entry = problems.get(line) ?? { fatal, routes: new Set() };
  entry.routes.add(route);
  problems.set(line, entry);
}

function add(route, item) {
  gallery.get(route).push(item);
}

async function openPage(browser, route, options, { intro = false } = {}) {
  const context = await browser.newContext(options);
  if (!intro) {
    await context.addInitScript(() => {
      sessionStorage.setItem('site-booted', '1');
      localStorage.setItem('sidebar-guide-v1', 'true');
    });
  }
  const page = await context.newPage();
  page.on('pageerror', (error) => report(route, `Error: ${error.message}`, true));
  page.on('console', (message) => {
    if (message.type() === 'error') report(route, `Console: ${message.text()}`, false);
  });
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (response.status() < 400) return;
    report(route, `${response.status()}: ${url.origin}${url.pathname}`, url.origin === ORIGIN);
  });
  await page.goto(ORIGIN + route + QUERY, { waitUntil: intro ? 'commit' : 'load' });
  return { context, page };
}

async function settle(page) {
  await page.locator('#main-content').waitFor({ timeout: 30_000 });
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2_500); // entrance animations
}

const scrollInfo = (page) =>
  page.locator('#main-content').evaluate((el) => ({
    view: el.clientHeight,
    max: el.scrollHeight - el.clientHeight,
    sideways: el.scrollWidth - el.clientWidth,
  }));

async function screenshots(browser, route, size, theme) {
  const { context, page } = await openPage(browser, route, { ...SIZES[size], colorScheme: theme });
  try {
    await settle(page);
    const shoot = async (label) => {
      const image = await page.screenshot({ type: 'jpeg', quality: 72, timeout: 60_000 });
      add(route, { group: `${size}, ${theme}`, label, type: 'image/jpeg', data: image });
    };
    await shoot('top');
    let { view, max, sideways } = await scrollInfo(page);
    if (sideways > 1) report(route, `Content is ${sideways}px wider than the ${size} screen`, false);
    let top = 0;
    let count = 1;
    while (top < max - 1 && count < MAX_SCREENS) {
      top = Math.min(top + view * 0.9, max);
      await page.locator('#main-content').evaluate((el, y) => el.scrollTo(0, y), top);
      await page.waitForTimeout(900);
      await shoot(`${Math.round((top / max) * 100)}%`);
      count += 1;
      ({ max } = await scrollInfo(page)); // pages can grow as sections load
    }
    if (top < max - 1) cutShort.add(`${route} (${size})`);
  } finally {
    await context.close();
  }
}

async function recording(browser, route, theme, { intro = false } = {}) {
  const viewport = { width: 1280, height: 720 };
  const { context, page } = await openPage(
    browser,
    route,
    { viewport, colorScheme: theme, recordVideo: { dir: path.join(OUT, 'raw'), size: viewport } },
    { intro },
  );
  try {
    await page.locator('#main-content').waitFor({ timeout: 45_000 });
    await page.waitForTimeout(4_000);
    if (!intro) {
      await page.mouse.move(viewport.width / 2, viewport.height / 2);
      const { max } = await scrollInfo(page);
      const steps = Math.min(40, Math.ceil(max / 250));
      for (let i = 0; i < steps; i += 1) {
        await page.mouse.wheel(0, Math.max(250, max / 40));
        await page.waitForTimeout(150);
      }
      await page.waitForTimeout(1_000);
    }
  } finally {
    await context.close();
  }
  const data = fs.readFileSync(await page.video().path());
  const group = intro ? 'intro' : 'recordings';
  add(route, { group, label: theme, type: 'video/webm', data });
}

async function runAll(jobs, workers) {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        await job.run().catch((error) => report(job.route, `Capture failed: ${error.message}`, true));
      }
    }),
  );
}

const escape = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function summary() {
  const lines = [];
  const list = [...problems].sort((a, b) => b[1].fatal - a[1].fatal);
  lines.push(list.length ? '### Problems found' : 'No errors on any page.', '');
  for (const [text, { fatal, routes }] of list) {
    const where = routes.size === gallery.size ? 'every page' : [...routes].join(', ');
    lines.push(`- ${fatal ? '❌' : '⚠️'} ${escape(text)} (${where})`);
  }
  if (cutShort.size) lines.push('', `Too long to capture in full: ${[...cutShort].join(', ')}.`);
  return `${lines.join('\n')}\n`;
}

function galleryPage() {
  const sections = [...gallery].map(([route, items]) => {
    const groups = Map.groupBy(items, (item) => item.group);
    const rows = [...groups.keys()].sort().map((group) => {
      const cells = groups.get(group).map(({ label, type, data }) => {
        const src = `data:${type};base64,${data.toString('base64')}`;
        const media = type.startsWith('video')
          ? `<video controls loop muted src="${src}"></video>`
          : `<img loading="lazy" alt="${route} ${group} ${label}" src="${src}">`;
        return `<figure>${media}<figcaption>${label}</figcaption></figure>`;
      });
      const kind = group.startsWith('phone') ? 'row phone' : 'row';
      return `<h3>${group}</h3><div class="${kind}">${cells.join('')}</div>`;
    });
    return `<section id="${route}"><h2>${route}</h2>${rows.join('')}</section>`;
  });
  const links = [...gallery.keys()].map((route) => `<a href="#${route}">${route}</a>`);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Visual preview</title>
<style>
body{margin:0 24px 48px;font:14px system-ui;background:#16181d;color:#e8eaed}
nav{position:sticky;top:0;z-index:1;display:flex;flex-wrap:wrap;gap:14px;padding:12px 0;background:#16181d}
a{color:#9ec5ff}h2{margin:36px 0 0}h3{margin:18px 0 8px;font-weight:500}
.row{display:flex;gap:12px;overflow-x:auto}figure{margin:0;flex:none}figcaption{padding:4px 0;color:#9aa0a6}
img,video{display:block;width:640px;border-radius:6px}.phone img{width:220px}pre{white-space:pre-wrap}
</style><nav>${links.join('')}</nav><pre>${escape(summary())}</pre>${sections.join('')}</html>`;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const routes = onlyRoutes.length ? onlyRoutes : readRoutes();
  for (const route of routes) gallery.set(route, []);

  const server = spawn('node_modules/.bin/vite', ['preview', '--port', PORT, '--strictPort'], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const browser = await chromium.launch();
  try {
    for (let tries = 0; ; tries += 1) {
      if (await fetch(ORIGIN).then((r) => r.ok, () => false)) break;
      if (tries === 50 || server.exitCode !== null) throw new Error('The preview server did not start');
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    const stills = routes.flatMap((route) =>
      Object.keys(SIZES).flatMap((size) =>
        THEMES.map((theme) => ({ route, run: () => screenshots(browser, route, size, theme) })),
      ),
    );
    const videos = routes.map((route) => ({ route, run: () => recording(browser, route, 'dark') }));
    if (gallery.has('/')) {
      for (const theme of THEMES) {
        videos.push({ route: '/', run: () => recording(browser, '/', theme, { intro: true }) });
      }
    }
    await runAll(stills, 4);
    await runAll(videos, 2); // fewer at once, so recordings stay smooth
  } finally {
    await browser.close();
    server.kill();
    fs.rmSync(path.join(OUT, 'raw'), { recursive: true, force: true });
  }

  fs.writeFileSync(path.join(OUT, 'visual-preview.html'), galleryPage());
  fs.writeFileSync(path.join(OUT, 'summary.md'), summary());
  console.log(summary());
  if ([...problems.values()].some((problem) => problem.fatal)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
