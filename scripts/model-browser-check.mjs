// Real fitted inference on an explicit synthetic fixture, isolated from the product API.
import { chromium } from '../frontend/node_modules/@playwright/test/index.mjs';
import assert from 'node:assert/strict';
const origin = process.env.PREVIEW_URL || 'http://127.0.0.1:3000';
const testApi = 'http://127.0.0.1:8002';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let submitted;
await page.route('**/api/**', async (route) => {
  const request = route.request();
  const path = new URL(request.url()).pathname.replace('/api', '');
  if (path === '/predict') submitted = request.postDataJSON();
  const response = await route.fetch({ url: testApi + path });
  await route.fulfill({ response });
});
try {
  const info = await (await context.request.get(testApi + '/model-info')).json();
  assert.equal(info.available, true);
  assert.equal(info.rows, 150, 'Synthetic fixture only');
  await page.goto(origin + '/prediction');
  await page.getByText('Modèle entraîné disponible', { exact: true }).waitFor();
  await page.getByLabel('Conditions météo').selectOption('Cloudy');
  await page.getByRole('button', { name: 'Prédire le temps de livraison' }).click();
  await page.locator('.result-number').waitFor();
  const expected = await (
    await context.request.post(testApi + '/predict', { data: submitted })
  ).json();
  assert.equal(
    await page.locator('.result-number').innerText(),
    expected.prediction_minutes.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + 'min',
  );
  assert.match(await page.locator('.result-summary').innerText(), /Nuageux/);
  await page.getByLabel('Densité du trafic').selectOption('High');
  assert.equal(
    await page.locator('.result-number').count(),
    0,
    'A changed input invalidates the previous result',
  );
  await page.getByRole('button', { name: 'Prédire le temps de livraison' }).click();
  await page.locator('.result-number').waitFor();
  await page.getByRole('button', { name: 'Nouvelle estimation' }).click();
  await page.locator('.result-empty').waitFor();
  await page.goto(origin + '/statistiques');
  await page.locator('.metric-row').waitFor();
  assert.match(await page.locator('.metric-row').innerText(), /150/);
  assert.equal(await page.locator('.recharts-wrapper').count(), 6);
  assert.equal(await page.locator('tbody tr').count(), 2);
  for (const chart of await page.locator('.chart-frame').all()) {
    await chart.scrollIntoViewIfNeeded();
    assert.ok((await chart.locator('svg').count()) > 0);
  }
  assert.deepEqual(errors, []);
  console.log(
    'OK: isolated synthetic QA — fitted-model response matches UI, stale result cleared, reset works, six charts and model comparison render. No product artifacts created.',
  );
} finally {
  await browser.close();
}
