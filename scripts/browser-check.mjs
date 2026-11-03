import { chromium } from '../frontend/node_modules/@playwright/test/index.mjs';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin = process.env.PREVIEW_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});
const errors = [];
const axeSource = await fs.readFile(
  new URL('../frontend/node_modules/axe-core/axe.min.js', import.meta.url),
  'utf8',
);
async function auditAccessibility(label) {
  await page.waitForTimeout(900);
  await page.evaluate(axeSource);
  const result = await page.evaluate(async () =>
    window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
    }),
  );
  assert.deepEqual(
    result.violations.map((v) => ({
      rule: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => ({ target: n.target, reason: n.failureSummary })),
    })),
    [],
    `Accessibilité ${label}`,
  );
}
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
});
page.on('pageerror', (e) => errors.push(e.message));
await fs.mkdir('test-results', { recursive: true });
try {
  for (const path of ['/', '/prediction', '/intelligence', '/statistiques', '/a-propos']) {
    const response = await page.goto(origin + path);
    assert.equal(response.status(), 200, path);
    await page.waitForTimeout(900);
    assert.equal(await page.locator('html').getAttribute('lang'), 'fr');
    assert.equal(await page.locator('h1').count(), 1, path);
    assert.equal(await page.locator('main').count(), 1, path);
    for (const img of await page.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      await img.evaluate((el) => el.decode());
      assert.ok(
        await img.evaluate((el) => el.complete && el.naturalWidth > 0),
        `Image manquante ${path}`,
      );
    }
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `Débordement ${path}`,
    );
    await auditAccessibility(path);
  }
  await page.goto(origin);
  await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => document.activeElement?.className),
    'skip-link',
    'Lien d’évitement accessible au clavier',
  );
  await page.keyboard.press('Enter');
  assert.equal(
    await page.evaluate(() => document.activeElement?.id),
    'contenu',
    'Le lien d’évitement place le focus sur le contenu',
  );
  await page.keyboard.press('Tab');
  await page.evaluate(() => document.activeElement?.blur());
  await page.getByRole('heading', { name: 'Chaque minute compte.' }).waitFor();
  for (const section of await page.locator('main section').all()) {
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(1100);
  await page.screenshot({ path: 'test-results/accueil-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Activer le thème sombre' }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  for (const section of await page.locator('main section').all()) {
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'test-results/accueil-sombre.png', fullPage: true });
  await auditAccessibility('thème sombre');
  await page.getByRole('button', { name: 'Activer le thème clair' }).click();
  await page.goto(origin + '/prediction');
  await page.getByLabel('Âge du livreur').fill('35');
  await page.getByLabel('Conditions météo').selectOption('Cloudy');
  await page.getByRole('button', { name: 'Prédire le temps de livraison' }).click();
  await page.locator('.error-message[role="alert"]').waitFor();
  assert.match(
    await page.locator('.error-message[role="alert"]').innerText(),
    /Modèle indisponible|service de prédiction/,
  );
  assert.equal(await page.locator('.result-number').count(), 0, 'Aucune prédiction inventée');
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(650);
  await page.screenshot({ path: 'test-results/prediction-desktop.png', fullPage: true });
  await page.goto(origin + '/statistiques');
  await page.locator('.analytics-empty').waitFor();
  assert.equal(await page.locator('.recharts-wrapper').count(), 0, 'Aucun graphique fictif');
  await page.getByRole('button', { name: 'Vérifier à nouveau' }).click();
  await page.locator('.analytics-empty').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin);
  await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  await page.locator('#mobile-menu').getByRole('link', { name: 'Prédiction', exact: true }).click();
  await page.waitForURL('**/prediction');
  assert.equal(await page.locator('#mobile-menu').count(), 0);
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Débordement mobile formulaire',
  );
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/prediction-mobile.png', fullPage: true });
  for (const path of ['/', '/intelligence', '/statistiques', '/a-propos']) {
    await page.goto(origin + path);
    await page.waitForTimeout(700);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `Débordement mobile ${path}`,
    );
  }
  await page.goto(origin);
  for (const section of await page.locator('main section').all()) {
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'test-results/accueil-mobile.png', fullPage: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
    'auto',
  );
  assert.deepEqual(errors, [], 'Erreurs JavaScript');
  console.log(
    'OK : 5 pages, images, français, responsive, thème persistant, formulaire, états sans modèle, menu mobile, mouvement réduit.',
  );
} finally {
  await browser.close();
}
