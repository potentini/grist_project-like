const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fixture = require('./timeline-fixture.cjs');

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const origin = new URL(process.env.TEST_ORIGIN || 'http://127.0.0.1:8766/');
  try {
    for (const width of [1440, 768, 390]) {
      const phone = width === 390;
      const page = await browser.newPage({ viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: width < 1000, isMobile: phone });
      const errors = [];
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://docs.getgrist.com/**', route => route.fulfill({ body: '' }));
      await page.addInitScript(fixture, { shared: true });
      const taskRows = view => view.locator('tr[data-node-id^="L3:src:Taches:1"]');
      const milestones = view => view.locator('.gantt-milestone[data-node-id^="L3:src:Taches:1"]');
      async function expand(view, id) {
        const toggle = view.locator('#' + id);
        await toggle.waitFor();
        if ((await toggle.innerText()).includes('déplier')) await toggle.click();
      }
      await page.goto(new URL('timeline.html', origin).href);
      await page.locator('.hierarchy-table').waitFor({ state: 'attached' });
      await expand(page, 'tableExpandAllBtn');
      await page.locator('#tableSelectAllBtn').click();
      await page.locator('button[data-planning-mode=timeline]').click();
      assert.equal(await milestones(page).count(), 3);
      await page.locator('button[data-planning-mode=table]').click();
      assert.equal(await taskRows(page).count(), 3);
      assert.equal(new Set(await taskRows(page).evaluateAll(rows => rows.map(row => row.dataset.nodeId))).size, 3);
      if (width === 1440) {
        await page.locator('#toggleDateEditBtn').click();
        const progress = taskRows(page).last().locator('[data-field=progress]');
        await progress.fill('40');
        await progress.press('Enter');
        await page.waitForFunction(() => window.db.Taches[0].Avancement === 0.4);
        await page.waitForFunction(() => [...document.querySelectorAll('tr[data-node-id^="L3:src:Taches:1"] [data-field=progress]')]
          .filter(input => input.value === '40').length === 3);
        assert.deepEqual(await page.evaluate(() => writes), [['UpdateRecord', 'Taches', 1, { Avancement: 0.4 }]]);

        await page.goto(new URL('timeline.html?nativeParents=1', origin).href);
        await page.locator('.hierarchy-table').waitFor({ state: 'attached' });
        await page.locator('tr[data-node-id="L1:src:Projets:2"]').waitFor();
        await expand(page, 'tableExpandAllBtn');
        assert.equal(await taskRows(page).count(), 1);
        await page.evaluate(() => setTimelineProjects([1, 2]));
        await page.locator('tr[data-node-id="L1:src:Projets:1"]').waitFor();
        await expand(page, 'tableExpandAllBtn');
        assert.equal(await taskRows(page).count(), 3);
      }
      if (!phone) {
        await page.goto(origin.href);
        await page.locator('#list [data-kind=projects][data-id="1"]').click();
        await page.locator('#detail [data-project-timeline]').click();
        const popup = page.frameLocator('#timelineFrame');
        await popup.locator('.task-row[data-node-id="L1:src:Projets:1"]').waitFor({ state: 'attached' });
        await popup.locator('.planning-display summary').click();
        await expand(popup, 'expandAllBtn');
        assert.equal(await milestones(popup).count(), 2);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS shared timeline branches, project scope, native filter refresh, and one Grist write for all occurrences');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
