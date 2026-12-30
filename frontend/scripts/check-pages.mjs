// Opens every page at four screen sizes. Reports sideways scrolling, small tap targets, console errors and
// accessibility problems (axe-core), and saves a full-page picture of each. Needs `npm run build:sample` and Chrome.
// Usage: node scripts/check-pages.mjs <output folder> [sizes, comma separated] [--live]
// With --live it uses the normal build and the real server on port 8080, and needs SAMPLE_PASSWORD.
import { mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const live = process.argv.includes('--live');
const args = process.argv.slice(2).filter((a) => a !== '--live');
const out = args[0] ?? 'page-check';
const sizes = { phone: [360, 780], tablet: [820, 1180], laptop: [1366, 768], large: [1920, 1080] };
const wanted = (args[1] ?? Object.keys(sizes).join()).split(',');
let pages = {
  dashboard: '/', tasks: '/tasks', trips: '/trips', calendar: '/trips/calendar', trip: '/trips/t2058', 'trip-cancelled': '/trips/t2064',
  'trip-new': '/trips/new?villa=calcara', 'trip-edit': '/trips/t2063/edit', villas: '/villas', villa: '/villas/corte', 'villa-new': '/villas/new',
  availability: '/villas/availability', map: '/villas/map', guests: '/contacts/guests', owners: '/contacts/owners', contact: '/contacts/c13',
  'contact-edit': '/contacts/c4/edit', transfers: '/transfers', vehicles: '/vehicles', payments: '/payments', fees: '/fees', staff: '/admin/users',
  flags: '/admin/flags', crm: '/admin/crm', audit: '/admin/audit', profile: '/profile', credits: '/credits', missing: '/nowhere', 'set-password': '/set-password#sample-token', 'sign-up': '/sign-up', 'sign-in': '/sign-in',
  'trips-empty': '/trips?state=empty', 'trips-error': '/trips?state=error', 'trips-loading': '/trips?state=loading',
};
const admin = { id: 'u1', name: 'Marta Velloni', email: 'admin@solmare.example', role: 'ADMIN' };
const problems = new Set();

await mkdir(out, { recursive: true });
const server = await preview({ build: { outDir: live ? 'dist' : 'dist-sample' }, preview: { port: 0 } });
const base = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch({ channel: 'chrome' });

let session;
if (live) {
  // Real records have generated ids, so ask the server for some.
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await page.goto(`${base}/sign-in`);
  await page.getByLabel('Email').fill(admin.email);
  await page.getByLabel('Password', { exact: true }).fill(process.env.SAMPLE_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Arriving today' }).waitFor();
  const get = async (path) => (await context.request.get(`/api${path}`)).json();
  const [confirmed, cancelled, villas, guests] = await Promise.all(['/trips?status=CONFIRMED', '/trips?status=CANCELLED', '/villas', '/contacts?kind=GUEST'].map(get));
  const [trip, gone, villa, guest] = [confirmed.items[0].id, cancelled.items[0].id, villas[0].id, guests[0].id];
  pages = { ...Object.fromEntries(Object.entries(pages).filter(([, path]) => !path.includes('state='))),
    trip: `/trips/${trip}`, 'trip-edit': `/trips/${trip}/edit`, 'trip-cancelled': `/trips/${gone}`, 'trip-new': `/trips/new?villa=${villa}`,
    villa: `/villas/${villa}`, contact: `/contacts/${guest}`, 'contact-edit': `/contacts/${guest}/edit` };
  session = await context.storageState();
  await context.close();
}

async function check(size, list) {
  const [width, height] = sizes[size];
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', storageState: session });
  if (!live) await context.addInitScript((user) => sessionStorage.setItem('solmare-sample-user', JSON.stringify(user)), admin);
  const page = await context.newPage();
  let label = '';
  const report = (text) => problems.add(`${label}: ${text}`);
  page.on('console', (m) => m.type() === 'error' && report(m.text()));
  page.on('pageerror', (e) => report(e.message));
  for (const [name, path] of list) {
    label = `${size} ${name}`;
    await page.goto(base + path);
    await page.locator('main h1, main h2').first().waitFor();
    if (!path.includes('loading')) await page.waitForFunction(() => !document.querySelector('main [role=status]')?.textContent.startsWith('Loading') && !document.querySelector('[aria-busy=true]'));
    await page.waitForLoadState('networkidle');
    const found = await page.evaluate(() => ({
      extra: document.documentElement.scrollWidth - window.innerWidth,
      small: [...document.querySelectorAll('button, input, select, textarea, header a')]
        .filter((el) => el.checkVisibility() && !['checkbox'].includes(el.type) && el.getBoundingClientRect().height < 40).map((el) => el.textContent || el.ariaLabel || el.id),
      cut: [...document.querySelectorAll('main button, main h1, main h2, main td, main dd')]
        .filter((el) => el.checkVisibility() && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline').map((el) => el.textContent.slice(0, 40)),
    }));
    if (found.extra > 0) report(`${found.extra}px of sideways scrolling`);
    if (found.small.length) report(`small targets: ${found.small.join(', ')}`);
    if (found.cut.length) report(`text does not fit: ${found.cut.join(' | ')}`);
    await page.evaluate(axe);
    const { violations } = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
    for (const v of violations) report(`accessibility, ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}`);
    await page.screenshot({ path: `${out}/${name}-${size}.jpg`, type: 'jpeg', quality: 78, fullPage: true });
  }
  await context.close();
}

// Two tabs per size keep it quick without overloading the computer.
const all = Object.entries(pages);
const half = Math.ceil(all.length / 2);
await Promise.all(wanted.flatMap((size) => [check(size, all.slice(0, half)), check(size, all.slice(half))]));
await browser.close();
await server.close();
console.log(problems.size ? [...problems].sort().join('\n') : `No problems on ${all.length} pages at: ${wanted.join(', ')}`);
process.exitCode = problems.size ? 1 : 0;
