const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { make, setup } = require('./mentions-fixture.cjs');

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:8954/';
    for (const role of ['owner', 'editor', 'denied', 'delegated']) {
      const model = make(true);
      model.mappingAccess = role;
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await context.addInitScript(setup, model);
      await context.route('https://docs.getgrist.com/**', route => route.fulfill({ body: '' }));
      const page = await context.newPage();
      await page.goto(origin);
      await page.locator('#list .list-toolbar').waitFor();
      const button = page.locator('#mappingButton');
      assert.equal(await button.isVisible(), role === 'owner');
      if (role === 'owner') {
        await button.click();
        await page.locator('#applyMapping').waitFor();
        await button.click();
      } else {
        await button.evaluate(element => element.click());
        assert.equal(await page.locator('#mapping').isVisible(), false);
      }
      await page.locator('nav [data-view=notes]').click();
      await page.getByRole('button', { name: 'Gérer les instances' }).click();
      const instances = page.getByRole('dialog', { name: 'Gérer les instances' });
      assert.equal(await instances.getByRole('button', { name: 'Configurer le mapping' }).count(), role === 'owner' ? 1 : 0);
      await instances.getByRole('button', { name: 'Fermer' }).click();
      await page.goto(new URL('timeline.html', origin).href);
      const timelineButton = page.locator('#toggleMappingPanelBtn');
      if (role === 'owner') await timelineButton.waitFor();
      else assert.equal(await timelineButton.isVisible(), false);
      await timelineButton.evaluate(element => element.click());
      if (role === 'owner') await page.locator('#mappingPanel').waitFor();
      else assert.equal(await page.locator('#mappingPanel').isVisible(), false);
      await context.close();
    }
    console.log('PASS owner-only mapping in workspace, instance management and timeline; denied and empty Grist permissions stay closed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
