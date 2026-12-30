// Photographs the 3D villa from every angle into public/villa. Only needed after changing tools/villa.
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

// Keep in step with FRAMES in VillaTurntable.tsx.
const frames = 41;
const [first, last] = [-1.17, 0.33];

const server = await createServer({ server: { port: 4320 } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 960 } });
await page.goto(`${server.resolvedUrls.local[0]}tools/villa/index.html`);
await page.waitForFunction(() => window.renderVilla, null, { timeout: 60000 });
await page.waitForTimeout(3000);
for (let i = 0; i < frames; i++) {
  const angle = first + ((last - first) * i) / (frames - 1);
  const picture = await page.evaluate((a) => window.renderVilla(a), angle);
  await writeFile(`public/villa/${String(i).padStart(2, '0')}.webp`, Buffer.from(picture.split(',')[1], 'base64'));
}
await browser.close();
await server.close();
console.log(`Rendered ${frames} pictures`);
