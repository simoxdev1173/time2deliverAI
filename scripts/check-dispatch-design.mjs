import { chromium } from '../frontend/node_modules/@playwright/test/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge'});
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
  await page.goto('http://127.0.0.1:3000/prediction');
  await page.getByRole('combobox',{name:'Heures',exact:true}).click();
  await page.getByRole('option',{name:'19',exact:true}).click();
  await page.getByRole('combobox',{name:'Minutes',exact:true}).click();
  await page.getByRole('option',{name:'45',exact:true}).click();
  await page.getByRole('combobox',{name:'État du véhicule',exact:true}).click();
  await page.getByRole('option',{name:'Excellent état',exact:true}).click();
  const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/predict'));
  await page.locator('button[type="submit"]').click();
  const response=await responsePromise;
  assert.equal(response.status(),200);
  const payload=response.request().postDataJSON();
  assert.equal(payload.order_hour,19.75);
  assert.equal(payload.vehicle_condition,0);
  await page.locator('.result-number').waitFor();
  await page.screenshot({path:'test-results/dispatch-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Nouvelle estimation'}).click();
  await page.locator('.result-empty').waitFor();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.result-empty')).opacity==='1');
  await page.screenshot({path:'test-results/dispatch-empty.png',fullPage:true});
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:844});
    await page.screenshot({path:`test-results/dispatch-mobile-${width}.png`,fullPage:true});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`No horizontal overflow at ${width}px`);
  }
  console.log('PASS: 24-hour picker, vehicle descriptions, API payload, desktop and mobile layouts.');
} finally { await browser.close(); }
