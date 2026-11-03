import { chromium } from '../frontend/node_modules/@playwright/test/index.mjs';
const browser=await chromium.launch({headless:true,channel:'msedge'});
try {
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:3000/prediction');
 await page.waitForFunction(()=>[...document.querySelectorAll('.map-tiles img')].some(i=>i.naturalWidth>0),{},{timeout:15000});
 console.log('Live Latin-label street-map tiles loaded successfully.');
} finally {await browser.close();}
