import { chromium } from '../frontend/node_modules/@playwright/test/index.mjs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true, channel:process.env.BROWSER_CHANNEL || 'msedge'});
try {
  const page = await browser.newPage();
  const errors=[];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:3000/prediction');
  const button=page.locator('button[type="submit"]');
  const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/predict'));
  await button.click();
  const response=await responsePromise;
  assert.equal(response.status(),200);
  const result=await response.json();
  assert.notEqual(result.model_id,'interface-demo');
  await page.locator('.result-number').waitFor();
  const displayed=await page.locator('.result-number').innerText();
  assert.ok(displayed.includes(result.prediction_minutes.toLocaleString('fr-FR',{maximumFractionDigits:1})));
  await page.getByRole('button',{name:'Nouvelle estimation'}).click();
  await page.locator('.result-empty').waitFor();
  await page.route('**/api/predict',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({detail:'Model unavailable for test'})}));
  await button.click();
  await page.getByText('Model unavailable for test').waitFor();
  assert.equal(await page.locator('.result-number').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: real API prediction matches browser, reset and API failure work.',result);
} finally {
  await browser.close();
}
