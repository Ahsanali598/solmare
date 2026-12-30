// Follows real work from start to end in Chrome: book, confirm, pay, arrange a transfer, cancel, and check the audit log.
// Needs `npm run build:sample` first. With --live it uses the normal build and the real server on port 8080,
// and needs SAMPLE_PASSWORD, the password the server loaded its sample accounts with.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const live = process.argv.includes('--live');
const server = await preview({ build: { outDir: live ? 'dist' : 'dist-sample' }, preview: { port: 0 } });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' });
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const button = (name) => page.getByRole('button', { name, exact: true });
const toast = (text) => page.getByText(text).waitFor();
const step = (text) => console.log(`ok  ${text}`);
const accessible = async (where) => {
  await page.evaluate(axe);
  const { violations } = await page.evaluate(() => window.axe.run());
  assert.deepEqual(violations.map((v) => `${v.id}: ${v.nodes[0].target}`), [], where);
};
// Sample data lives in memory, so move between pages with links instead of reloading.
const goTo = async (section, link) => {
  await button('Menu').click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  const heading = menu.getByRole('button', { name: section, exact: true });
  if ((await heading.getAttribute('aria-expanded')) === 'false') await heading.click();
  await menu.getByRole('link', { name: link, exact: true }).click();
};
const signIn = async (role) => {
  if (live) {
    await page.getByLabel('Email').fill(`${role.toLowerCase()}@solmare.example`);
    await page.getByLabel('Password', { exact: true }).fill(process.env.SAMPLE_PASSWORD);
  } else await button(role).click();
  await button('Sign in').click();
  await page.getByRole('heading', { name: 'Arriving today' }).waitFor();
};

await page.goto(server.resolvedUrls.local[0]);
await signIn('Operations');
step('operations signs in');

await goTo('Villas', 'Availability');
await page.getByLabel('Guests', { exact: true }).fill('9');
await button('Search').click();
await page.getByRole('heading', { name: / free, / }).waitFor();
await page.getByRole('main').getByRole('link').first().click();
await page.getByLabel('Lead guest').selectOption({ label: 'Jonas Rask' });
await page.getByLabel('Concierge').selectOption({ label: 'Ines Corvara' });
await page.getByLabel('Number of guests').fill('40');
await button('Create trip').click();
await page.getByText(/sleeps up to/).waitFor();
await page.getByLabel('Number of guests').fill('4');
await button('Create trip').click();
await toast(/Trip SM-\d+ created/);
await page.getByRole('heading', { name: 'Timeline' }).waitFor();
step('a free villa is found and booked, after a party that is too large is refused');

await button('Confirm trip').click();
await toast('Trip confirmed');
step('the trip is confirmed');

await button('Take test payment').click();
const pay = page.getByRole('dialog', { name: 'Take test payment' });
await accessible('payment dialog');
await pay.getByLabel('Amount in euros').fill('500');
await pay.getByLabel('Test bank result').selectOption('decline');
await pay.getByRole('button', { name: 'Take test payment' }).click();
await pay.getByRole('alert').waitFor();
await pay.getByLabel('Test bank result').selectOption('approve');
await pay.getByRole('button', { name: 'Take test payment' }).click();
await toast('Test payment of €500.00 taken');
step('a declined payment is explained, then an approved one is recorded');

await button('Book a transfer').click();
const transfer = page.getByRole('dialog', { name: 'Book a transfer' });
await transfer.getByLabel('Vehicle', { exact: true }).selectOption({ label: 'Cream estate car, 5 seats' });
await transfer.getByLabel('From', { exact: true }).fill('Airport');
await transfer.getByRole('button', { name: 'Book transfer' }).click();
await toast('Transfer booked');
step('a transfer is booked');

await button('Cancel trip').click();
await page.keyboard.press('Escape');
await button('Cancel trip').click();
const cancel = page.getByRole('dialog', { name: 'Cancel this trip?' });
await cancel.getByRole('button', { name: 'Cancel trip' }).click();
await cancel.getByText(/Write a short reason/).waitFor();
await cancel.getByLabel('Reason').fill('Guest changed their plans');
await cancel.getByRole('button', { name: 'Cancel trip' }).click();
await toast('Trip cancelled');
step('Escape closes the dialog, a reason is required, and the trip is cancelled');

await button('Your account').click();
await button('Sign out').first().click();
await signIn('Admin');
await goTo('Administration', 'Audit log');
await page.getByRole('cell', { name: /Changed status Trip SM-/ }).first().waitFor();
await page.getByRole('cell', { name: 'Teo Castellane' }).first().waitFor();
step('the admin sees those changes in the audit log');

await button('Your account').click();
await button('Sign out').first().click();
await signIn('Concierge');
await goTo('People', 'Guests');
await page.getByRole('link', { name: 'Haruto Tanabe' }).click();
await page.getByRole('heading', { name: 'Haruto Tanabe' }).waitFor();
assert.equal(await page.getByText('Hidden for your role').count(), 2);
step('private details are hidden from the concierge');

if (live) {
  await page.reload();
  await page.getByRole('heading', { name: 'Haruto Tanabe' }).waitFor();
  step('a reload keeps the person signed in');
  await page.context().clearCookies();
  await goTo('People', 'Owners');
  await page.getByText('You were signed out').waitFor();
  step('an ended session leads to the sign-in page with an explanation');
  // The browser itself reports the two kinds of refusal this script causes on purpose.
  assert.equal(errors.filter((e) => e.includes('status of 422')).length, 1);
  errors.splice(0, errors.length, ...errors.filter((e) => !/status of 4(01|22)/.test(e)));
}
assert.deepEqual(errors, []);
await browser.close();
await server.close();
console.log('Walkthrough finished without errors');
