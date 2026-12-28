// Captures the built site for visual review: screenshots of every page in both
// themes and two sizes, plus recordings of the intro and of each page.
//
//   bun run build && node .github/scripts/capture.cjs [output folder] [/route ...]
//
// Writes visual-preview.html, which holds every image and recording, and summary.md.
// Exits with 1 when a page throws an error or one of the site's files is missing.
// Playwright must be resolvable, through NODE_PATH if it isn't installed here.
//
// 3D is slow without a GPU, so CI splits the work over several machines. With
// SHARD=2/5 set, this does the second fifth of the work and writes it to a
// part file. Then this command joins the parts:
//
//   node .github/scripts/capture.cjs --merge <parts folder> <output folder>

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const PARTS = args[0] === '--merge' ? path.resolve(args[1]) : null;
const [outArg = 'preview', ...onlyRoutes] = PARTS ? args.slice(2) : args;
const OUT = path.resolve(outArg);
const [SHARD, SHARDS] = (process.env.SHARD ?? '1/1').split('/').map(Number);
const PORT = 4173;
const ORIGIN = `http://localhost:${PORT}`;

// CI has no GPU, so 3D that turns itself off on slow machines has to be forced
// on here. Add the switch for a new 3D feature to this list.
const QUERY = '?glass=webgl&quality=full';

// Pages with a parameter in their path can't be read from the router.
const EXTRA_ROUTES = ['/not-a-page'];

const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
};
const THEMES = ['light', 'dark'];
const SCROLL_TIME = 8_000;
const MAX_SCREENS = 12; // longer pages are sampled evenly

const problems = new Map(); // text -> { fatal, routes }
const gallery = new Map(); // route -> [{ group, label, type, data }]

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
      localStorage.setItem('intro-seen', '1');
    });
  }
  context.setDefaultTimeout(90_000);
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
  await page.locator('#main-content').waitFor();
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

const scrollTo = (page, top) =>
  page.locator('#main-content').evaluate((el, y) => el.scrollTo(0, y), top);

async function screenshots(browser, route, size, theme) {
  const { context, page } = await openPage(browser, route, { ...SIZES[size], colorScheme: theme });
  try {
    await settle(page);
    const shoot = async (label) => {
      const image = await page.screenshot({ type: 'jpeg', quality: 72 }).catch((error) => {
        throw new Error(`${error.message} (${size}, ${theme}, at ${label})`);
      });
      add(route, { group: `${size}, ${theme}`, label, type: 'image/jpeg', data: image.toString('base64') });
    };
    await shoot('top');
    const { view, max, sideways } = await scrollInfo(page);
    if (sideways > 1) report(route, `Content is ${sideways}px wider than the ${size} screen`, false);
    const stops = Math.min(MAX_SCREENS - 1, Math.ceil(max / (view * 0.9)));
    for (let stop = 1; stop <= stops; stop += 1) {
      await scrollTo(page, (max * stop) / stops);
      await page.waitForTimeout(900);
      await shoot(`${Math.round((stop / stops) * 100)}%`);
    }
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
    await page.locator('#main-content').waitFor();
    // On a first visit the page gets ready behind the loading screen.
    await page.locator('#boot').waitFor({ state: 'detached' });
    await page.waitForTimeout(4_000);
    if (intro) {
      // The intro film, then the page it hands over to.
      await page.locator('.intro').waitFor({ state: 'detached', timeout: 60_000 });
      await page.waitForTimeout(2_000);
    } else {
      const { max } = await scrollInfo(page);
      const start = Date.now();
      for (let progress = 0; max > 0 && progress < 1; ) {
        progress = Math.min(1, (Date.now() - start) / SCROLL_TIME);
        await scrollTo(page, max * progress);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(1_000);
    }
  } finally {
    await context.close();
  }
  const data = fs.readFileSync(await page.video().path());
  const group = intro ? 'intro' : 'recordings';
  add(route, { group, label: theme, type: 'video/webm', data: data.toString('base64') });
}

// Every job gets a fresh browser. Pages in one browser share a renderer for 3D,
// so a heavy page slows its neighbours and can break the page that comes after it.
async function runAll(jobs, workers) {
  const { chromium } = require('playwright');
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const browser = await chromium.launch();
        await job
          .run(browser)
          .catch((error) => report(job.route, `Capture failed: ${error.message}`, true));
        await browser.close();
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
  return `${lines.join('\n')}\n`;
}

function galleryPage() {
  const sections = [...gallery].map(([route, items]) => {
    const groups = Map.groupBy(items, (item) => item.group);
    const rows = [...groups.keys()].sort().map((group) => {
      const cells = groups.get(group).map(({ label, type, data }) => {
        const src = `data:${type};base64,${data}`;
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

async function capture() {
  const routes = onlyRoutes.length ? onlyRoutes : readRoutes();
  for (const route of routes) gallery.set(route, []);

  const stills = routes.flatMap((route) =>
    Object.keys(SIZES).flatMap((size) =>
      THEMES.map((theme) => ({
        route,
        run: (browser) => screenshots(browser, route, size, theme),
      })),
    ),
  );
  const videos = routes.map((route) => ({
    route,
    run: (browser) => recording(browser, route, 'dark'),
  }));
  if (gallery.has('/')) {
    for (const theme of THEMES) {
      videos.push({
        route: '/',
        run: (browser) => recording(browser, '/', theme, { intro: true }),
      });
    }
  }
  const mine = (jobs) => jobs.filter((_, index) => index % SHARDS === SHARD - 1);

  const server = spawn('node_modules/.bin/vite', ['preview', '--port', PORT, '--strictPort'], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  try {
    for (let tries = 0; ; tries += 1) {
      if (await fetch(ORIGIN).then((r) => r.ok, () => false)) break;
      if (tries === 50 || server.exitCode !== null) throw new Error('The preview server did not start');
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    await runAll(mine(stills), 2);
    await runAll(mine(videos), 1); // one at a time, so recordings stay smooth
  } finally {
    server.kill();
    fs.rmSync(path.join(OUT, 'raw'), { recursive: true, force: true });
  }
}

function writePart() {
  const part = {
    gallery: [...gallery],
    problems: [...problems].map(([text, { fatal, routes }]) => [text, fatal, [...routes]]),
  };
  fs.writeFileSync(path.join(OUT, `part-${SHARD}.json`), JSON.stringify(part));
}

function readParts() {
  for (const file of fs.readdirSync(PARTS).sort()) {
    const part = JSON.parse(fs.readFileSync(path.join(PARTS, file), 'utf8'));
    for (const [route, items] of part.gallery) {
      gallery.set(route, [...(gallery.get(route) ?? []), ...items]);
    }
    for (const [text, fatal, routes] of part.problems) {
      for (const route of routes) report(route, text, fatal);
    }
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  if (PARTS) readParts();
  else await capture();

  if (SHARDS > 1) {
    writePart();
    return; // the merge reports the problems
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
