import { chromium } from '../frontend/node_modules/@playwright/test/index.mjs';
import assert from 'node:assert/strict';
import { arrivalAt, formatArrival } from '../frontend/lib/arrival.ts';
// Calendar rollover, leap day, and Moroccan Ramadan timezone offset.
assert.equal(arrivalAt('2026-12-31', 23.75, 30).toISOString(), '2026-12-31T23:15:00.000Z');
assert.match(formatArrival(arrivalAt('2026-12-31', 23.75, 30)).day, /1 janvier 2027/);
assert.equal(
  formatArrival(arrivalAt('2028-02-28', 23.75, 30)).day.includes('29 février 2028'),
  true,
);
assert.equal(arrivalAt('2026-02-20', 12, 30).toISOString(), '2026-02-20T12:30:00.000Z');
assert.equal(arrivalAt('2026-11-03', 12, 30).toISOString(), '2026-11-03T11:30:00.000Z');
assert.equal(arrivalAt('2026-02-30', 12, 30), null);
assert.equal(arrivalAt('', 12, 30), null);
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
    timezoneId: 'America/New_York',
  });
  await page.route('https://tile.openstreetmap.de/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#f1eee7"/><path d="M0 60H256M0 190H256M65 0V256M190 0V256" stroke="#fff" stroke-width="12"/><path d="M0 120L256 60" stroke="#f5d482" stroke-width="8"/><text x="80" y="55" font-size="10" fill="#304f5b">Test street tile</text></svg>',
    }),
  );
  await page.goto('http://127.0.0.1:3000/prediction');
  await page.locator('.result-topline').waitFor();
  assert.equal(await page.locator('.model-summary,.journey-caption').count(), 0);
  assert.equal(
    await page.locator('.choice-icon,.privacy-note,.result-clock').count(),
    0,
  );
  assert.equal(
    await page.getByText('Aucun nom ni adresse personnelle demandé.', { exact: true }).count(),
    0,
  );
  await page.getByRole('combobox', { name: 'Heures', exact: true }).click();
  await page.getByRole('option', { name: '23', exact: true }).click();
  await page.getByRole('combobox', { name: 'Minutes', exact: true }).click();
  await page.getByRole('option', { name: '59', exact: true }).click();
  // Opening the client-side select first also confirms hydration before filling the native input.
  await page.getByLabel('Date de départ', { exact: true }).fill('2026-12-31');
  const responsePromise = page.waitForResponse((r) => r.url().endsWith('/api/predict'));
  await page.locator('button[type="submit"]').click();
  const response = await responsePromise;
  assert.equal(response.status(), 200);
  const result = await response.json();
  assert.equal(
    'departureDate' in response.request().postDataJSON(),
    false,
    'Date is for arrival display, not a new untrained model feature',
  );
  const expected = formatArrival(arrivalAt('2026-12-31', 23 + 59 / 60, result.prediction_minutes));
  await page.locator('.arrival-detail').waitFor();
  assert.equal(await page.locator('.estimate-note').count(), 0, 'Prediction notes are removed');
  assert.ok((await page.locator('.arrival-detail').innerText()).includes(expected.time));
  assert.equal(await page.locator('.arrival-detail time').textContent(), expected.day);
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector('.result-number')).opacity === '1',
  );
  const form = await page.locator('.prediction-form').boundingBox(),
    column = await page.locator('.result-column').boundingBox();
  assert.ok(Math.abs(form.height - column.height) < 2);
  await page.screenshot({ path: 'test-results/arrival-card-desktop.png', fullPage: true });
  await page.getByLabel('Date de départ', { exact: true }).fill('2027-01-01');
  assert.equal(await page.locator('.result-number').count(), 0);
  await page.getByRole('button', { name: 'Choisir le départ et l’arrivée', exact: true }).click();
  const dialog = page.getByRole('dialog');
  assert.deepEqual(await dialog.locator('.map-city option').allTextContents(), [
    'Casablanca',
    'Rabat',
  ]);
  await dialog.getByLabel('Aller à').selectOption('Rabat');
  await dialog.getByRole('region', { name: 'Carte de sélection du trajet' }).focus();
  await page.keyboard.press('Enter');
  assert.match(await dialog.locator('.map-endpoints').innerText(), /34\.0209, -6\.8416/);
  await page.getByRole('button', { name: 'Fermer la carte' }).click();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `No overflow at ${width}`,
    );
    await page.screenshot({ path: `test-results/arrival-mobile-${width}.png`, fullPage: true });
  }
  console.log(
    'PASS: Morocco arrival dates, midnight/year/leap-day rollover, timezone independence, new card, no decorative icons/privacy note, Casablanca/Rabat map choices, equal heights, mobile.',
  );
} finally {
  await browser.close();
}
