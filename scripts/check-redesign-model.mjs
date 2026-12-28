import assert from 'node:assert/strict';
import app from '../frontend/.vercel/output/functions/__server.func/index.mjs';

// Exercise the built Vercel handler, including SSR loaders and real server functions.
const base = (process.env.DELIVERYIQ_API_URL || 'https://time2deliverai.onrender.com').replace(
  /\/+$/,
  '',
);
const payload = {
  distance_km: 6.2,
  weather: 'Sunny',
  traffic: 'Medium',
  vehicle: 'scooter',
  order_hour: 12.5,
  age: 30,
  ratings: 4.5,
  vehicle_condition: 1,
  multiple_deliveries: 0,
  festival: 'No',
  city: 'Metropolitan',
  order_type: 'Meal',
};
const response = await fetch(`${base}/predict`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
  signal: AbortSignal.timeout(75000),
});
assert.equal(response.status, 200);
const prediction = await response.json();
assert.ok(prediction.prediction_minutes > 0);

async function page(path) {
  const response = await app.fetch(new Request(`http://localhost${path}`));
  assert.equal(response.status, 200, path);
  return response.text();
}
assert.match(await page('/'), /Estimer le temps/);
assert.match(await page('/resultat'), /Pas encore d&#x27;estimation|Pas encore d'estimation/);
assert.match(await page('/resultat?d=51'), /Ces valeurs ne passent pas/);
const started = performance.now();
const result = await page('/resultat?d=6.2&w=Sunny&t=Medium&v=scooter&h=12%3A30');
console.log(`Result page rendered in ${Math.round(performance.now() - started)} ms`);
assert.match(result, /Voir les facteurs/);
assert.ok(
  result.includes(`data-testid="minutes">${Math.round(prediction.prediction_minutes)}</span>`),
  'SSR result must match the live model',
);
const arrivalMinutes = 12 * 60 + 30 + Math.round(prediction.prediction_minutes);
const arrival = `${String(Math.floor(arrivalMinutes / 60) % 24).padStart(2, '0')}:${String(arrivalMinutes % 60).padStart(2, '0')}`;
assert.ok(result.includes(arrival), 'Arrival must use the actual prediction');
assert.match(await page('/analyses'), /Comment le mod/);
console.log(
  `Built Vercel handler passed: planning, empty/invalid result, live estimate (${prediction.prediction_minutes} min, model ${prediction.model_id}), arrival and analytics.`,
);
