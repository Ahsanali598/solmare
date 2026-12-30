// Builds screenshots of the finished pages and checks each one for sideways scrolling and console errors.
// Run `npm run build:sample` first, then `node scripts/screenshots.mjs [output folder]`. Uses the installed Chrome.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const out = process.argv[2] ?? '../docs/screenshots';
const sizes = { phone: [360, 780], tablet: [820, 1180], laptop: [1366, 768], large: [1920, 1080] };
const problems = [];

await mkdir(out, { recursive: true });
const server = await preview({ build: { outDir: 'dist-sample' }, preview: { port: 4319, strictPort: true } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome' });

async function run([name, [width, height]]) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900 });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));

  const check = async (label) => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (extra > 0) problems.push(`${name} ${label}: ${extra}px of sideways scrolling`);
    const small = await page.evaluate(() => [...document.querySelectorAll('button, header a')]
      .filter((el) => el.checkVisibility() && el.getBoundingClientRect().height < 40).map((el) => el.textContent || el.ariaLabel));
    if (small.length) problems.push(`${name} ${label}: small targets ${small.join(', ')}`);
  };
  const shot = (label, options) => page.screenshot({ path: `${out}/${label}-${name}.jpg`, type: 'jpeg', quality: 82, ...options });

  // Long tasks are moments when the page cannot respond.
  await page.addInitScript(() => {
    window.longest = 0;
    new PerformanceObserver((list) => list.getEntries().forEach((e) => { window.longest = Math.max(window.longest, e.duration); }))
      .observe({ type: 'longtask', buffered: true });
  });
  await page.goto(`${url}sign-in`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1900);
  await check('sign-in');
  await shot('sign-in');

  await page.getByRole('button', { name: 'Admin' }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Arriving today' }).waitFor();
  await page.waitForLoadState('networkidle');
  await check('dashboard');
  await shot('dashboard');

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Trips' }).click();
  await page.waitForTimeout(800);
  await check('menu');
  await shot('menu');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  const villa = page.getByRole('slider', { name: 'Turn the model villa' });
  await villa.scrollIntoViewIfNeeded();
  const box = await villa.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y, { steps: 6 });
  await page.mouse.up();
  if (await villa.getAttribute('aria-valuenow') !== '30') problems.push(`${name}: dragging did not turn the villa`);
  await page.waitForLoadState('networkidle');
  await shot('villa-model');

  // Visit every photo so the full-page picture has no gaps.
  for (let y = 0; y < await page.evaluate(() => document.body.scrollHeight); y += 600) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(900);
  await shot('dashboard-full', { fullPage: true });
  console.log(`${name}: longest pause ${Math.round(await page.evaluate(() => window.longest))} ms`);
  if (name === 'phone' || name === 'laptop') {
    for (const [state, text] of [['error', 'Today’s plan didn’t load'], ['empty', 'No tasks for today.'], ['loading', 'Loading today’s plan']]) {
      await page.goto(`${url}?state=${state}`);
      await page.getByText(text).waitFor({ state: 'attached' });
      await check(state);
      await shot(`state-${state}`);
    }
  }
  await context.close();
}

const wanted = process.argv[3]?.split(',');
await Promise.all(Object.entries(sizes).filter(([name]) => !wanted || wanted.includes(name)).map(run));
await browser.close();
await server.close();
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'No problems found');
process.exitCode = problems.length ? 1 : 0;
