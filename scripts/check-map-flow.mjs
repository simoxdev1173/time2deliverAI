import { chromium } from '../frontend/node_modules/@playwright/test/index.mjs';
import assert from 'node:assert/strict';
import { project, unproject, distanceKm } from '../frontend/lib/geo.ts';
for (const point of [
  { lat: 12.9716, lng: 77.5946 },
  { lat: 33.57, lng: -7.59 },
  { lat: -30, lng: 160 },
]) {
  const pixel = project(point, 13),
    actual = unproject(pixel.x, pixel.y, 13);
  assert.ok(Math.abs(actual.lat - point.lat) < 1e-8);
  assert.ok(Math.abs(actual.lng - point.lng) < 1e-8);
}
assert.ok(Math.abs(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 111.19508) < 0.0001);
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Keep interaction QA independent of the public tile service and avoid tile scraping.
  await page.route('https://tile.openstreetmap.de/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e4eae5"/><path d="M0 65H256M0 193H256M65 0V256M193 0V256" stroke="#fff" stroke-width="10"/></svg>',
    }),
  );
  await page.goto('http://127.0.0.1:3000/prediction');
  assert.equal(await page.locator('footer').count(), 0);
  async function equalColumns() {
    const a = await page.locator('.prediction-form').boundingBox(),
      b = await page.locator('.result-column').boundingBox();
    assert.ok(Math.abs(a.height - b.height) < 2, `Columns equal: ${a.height}, ${b.height}`);
    assert.ok(Math.abs(a.y - b.y) < 2);
  }
  await page.locator('.result-topline').waitFor();
  await equalColumns();
  await page.getByRole('button', { name: 'Choisir le départ et l’arrivée', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  assert.equal(
    await dialog.getByRole('button', { name: 'Utiliser ce trajet', exact: true }).isDisabled(),
    true,
  );
  const map = dialog.getByRole('region', { name: 'Carte de sélection du trajet' });
  await map.click({ position: { x: 300, y: 150 } });
  assert.equal(
    await dialog.getByRole('button', { name: 'Utiliser ce trajet', exact: true }).isDisabled(),
    true,
  );
  await map.click({ position: { x: 430, y: 220 } });
  assert.equal(await map.locator('.map-pin').count(), 2);
  assert.match(
    await dialog.locator('.map-endpoints').innerText(),
    /-7\./,
    'Selected longitude stays near Casablanca',
  );
  await dialog.getByRole('button', { name: 'Utiliser ce trajet', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.result-route-map .map-pin').count(), 2);
  const responsePromise = page.waitForResponse((r) => r.url().endsWith('/api/predict'));
  await page.locator('button[type="submit"]').click();
  const response = await responsePromise;
  assert.equal(response.status(), 200);
  const distance = response.request().postDataJSON().distance_km;
  assert.ok(distance > 0.05 && distance < 50);
  await page.locator('.result-number').waitFor();
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('.result-number')).opacity === '1' &&
      getComputedStyle(document.querySelector('.result-content')).opacity === '1',
  );
  assert.equal(
    await page.locator('.result-route-map .map-pin').count(),
    2,
    'Map persists after prediction',
  );
  assert.equal(await page.locator('.result-endpoints').count(),0,'No coordinate row below the map');
  for (const pin of await page.locator('.result-route-map .map-pin').all()) {
    const bounds = await pin.boundingBox(),
      mapBounds = await page.locator('.result-route-map').boundingBox();
    assert.ok(
      bounds.x >= mapBounds.x && bounds.x < mapBounds.x + mapBounds.width,
      'Marker fits visible result map',
    );
  }
  await equalColumns();
  await page.screenshot({ path: 'test-results/map-result-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Modifier le trajet sur la carte' }).click();
  await dialog.getByText('Saisir les coordonnées', { exact: true }).click();
  for (const [label, value] of Object.entries({
    'Latitude A': '33.59',
    'Longitude A': '-7.61',
    'Latitude B': '33.61',
    'Longitude B': '-7.63',
  }))
    await dialog.getByLabel(label, { exact: true }).fill(value);
  await dialog.getByRole('button', { name: 'Placer les points', exact: true }).click();
  await dialog.getByRole('button', { name: 'Utiliser ce trajet', exact: true }).click();
  assert.equal(
    await page.locator('.result-number').count(),
    0,
    'Changing route clears old prediction',
  );
  const slider = page.locator('#distance');
  await slider.fill('10');
  assert.equal(
    await page.locator('.result-route-map .map-pin').count(),
    0,
    'Manual distance clears mapped points',
  );
  await page.locator('.advanced summary').click();
  await equalColumns();
  await page.locator('.advanced summary').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Choisir le départ et l’arrivée', exact: true }).click();
  await dialog.waitFor();
  const mobileMap = dialog.getByRole('region', { name: 'Carte de sélection du trajet' });
  await mobileMap.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.screenshot({ path: 'test-results/map-picker-mobile.png', fullPage: true });
  await dialog.getByRole('button', { name: 'Utiliser ce trajet', exact: true }).click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: 'test-results/map-layout-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: equal heights, no footer, A/B selection, real model distance, persistent result map, coordinate entry, stale-result clearing, expanded form, mobile and keyboard map flow.',
  );
} finally {
  await browser.close();
}
