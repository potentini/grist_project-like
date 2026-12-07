const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fixture = require('./timeline-fixture.cjs');

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const origin = new URL(process.env.TEST_ORIGIN || 'http://127.0.0.1:8766/');
  try {
    for (const width of [1440, 768, 390]) {
      const touch = width < 1000;
      const page = await browser.newPage({ viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: touch, isMobile: width === 390 });
      const errors = [];
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://docs.getgrist.com/**', route => route.fulfill({ body: '' }));
      await page.addInitScript(fixture, { shared: true, renamedLevels: true, adaptiveColumns: true });
      await page.goto(new URL('timeline.html', origin).href);
      const table = page.locator('#tableView'), timeline = page.locator('#ganttContainer');
      await table.locator('.hierarchy-table').waitFor();
      for (const [level, name] of [[2, 'Livrable'], [3, 'Étape']]) {
        const label = table.locator(`tr.level-${level} .table-level-label`).first();
        assert.equal(await label.innerText(), `N${level}`);
        assert.equal(await label.getAttribute('title'), name);
      }
      const topBar = () => page.locator('.workspace-header :is(nav,.workspace-commands)').allTextContents();
      const topBarBounds = () => page.locator('.workspace-header > :is(nav,.workspace-commands)').evaluateAll(elements => elements.map(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        const header = element.closest('.workspace-header').getBoundingClientRect();
        return [x - header.x, y - header.y, width, height].map(value => Math.round(value));
      }));
      const timelineHeader = (await topBar()).map(line => line.replace(/\s+/g, ''));
      const commandRightGap = () => page.locator('.workspace-commands').evaluate(commands =>
        commands.getBoundingClientRect().right - commands.lastElementChild.getBoundingClientRect().right);
      const timelineHeaderBounds = await topBarBounds();
      assert.ok(Math.abs(await commandRightGap()) < 1);
      assert.equal(timelineHeaderBounds[0][1], timelineHeaderBounds[1][1]);
      assert.ok(timelineHeaderBounds[1][0] > timelineHeaderBounds[0][0]);
      assert.equal(await page.locator('button[data-planning-mode=split]').getAttribute('aria-pressed'), 'true');
      assert.equal(await timeline.isVisible(), true);
      if (width > 700) {
        const aligned = await page.evaluate(() => {
          const table = [...document.querySelectorAll('tbody tr[data-node-id]')];
          const tracks = [...document.querySelectorAll('.grid-row[data-node-id]')];
          return table.length === tracks.length && table.every((row, i) => row.dataset.nodeId === tracks[i].dataset.nodeId &&
            Math.abs(row.getBoundingClientRect().top - tracks[i].getBoundingClientRect().top) < 1);
        });
        assert.equal(aligned, true);
        await table.locator('tr[data-node-id="L1:src:Projets:1"] [data-table-toggle]').click();
        assert.equal(await timeline.locator('.grid-row[data-node-id]').count(), await table.locator('tbody tr').count());
        await table.locator('tr[data-node-id="L1:src:Projets:1"] [data-table-toggle]').click();
        await table.locator('tr[data-node-id^="L3:src:Taches:1"]').first().locator('td').first().click();
        assert.equal(await table.locator('tr.selected[data-node-id^="L3:src:Taches:1"]').count(), 3);
        await page.setViewportSize({ width, height: 440 });
        await page.locator('#hierarchyTableWrap').evaluate(element => { element.scrollTop = 68; });
        await page.waitForFunction(() => document.querySelector('.gantt-body').scrollTop === 68);
        await page.locator('.gantt-body').evaluate(element => { element.scrollTop = 34; });
        await page.waitForFunction(() => document.querySelector('#hierarchyTableWrap').scrollTop === 34);
        await page.setViewportSize({ width, height: 900 });
      }

      await page.locator('button[data-planning-mode=table]').click();
      assert.equal(await timeline.isVisible(), false);
      const handle = table.getByRole('separator', { name: 'Largeur de la colonne titre' });
      const titleWidth = () => table.locator('th').first().evaluate(element => element.getBoundingClientRect().width);
      const initialTitleWidth = await titleWidth();
      assert.equal(initialTitleWidth, 240);
      const wrapper = table.locator('#hierarchyTableWrap');
      const tableFit = () => wrapper.evaluate(element => ({
        available: element.clientWidth,
        table: element.querySelector('table').getBoundingClientRect().width,
      }));
      const room = await tableFit();
      if (width === 1440) {
        assert.ok(Math.abs(room.table - room.available) < 1);
        const status = table.getByRole('columnheader', { name: /Statut/ });
        const initialStatusWidth = (await status.boundingBox()).width;
        await page.setViewportSize({ width: 1660, height: 900 });
        await page.waitForFunction(minimum => {
          const header = [...document.querySelectorAll('#tableView th')].find(cell => cell.textContent.trim().startsWith('Statut'));
          return header?.getBoundingClientRect().width > minimum;
        }, initialStatusWidth);
        await page.waitForFunction(expected =>
          document.querySelector('#tableView th')?.getBoundingClientRect().width === expected, initialTitleWidth);
        await page.setViewportSize({ width, height: 900 });
      } else {
        assert.ok(room.table > room.available);
      }

      const fullCell = table.getByText('En attente de validation par le comité de pilotage et les partenaires du projet', { exact: true })
        .and(table.locator('td .table-cell-readonly'));
      assert.ok(await fullCell.evaluate(element => element.scrollWidth <= element.clientWidth));
      await page.locator('.planning-display summary').click();
      await page.locator('#tableFieldSelectBtn').click();
      await page.getByText('Position dans le portefeuille de projets (N1)', { exact: true }).click();
      await page.locator('.planning-display summary').click();
      const extraHeader = table.locator('th .table-header-cell > span').filter({ hasText: 'Position dans le portefeuille de projets' });
      assert.ok(await extraHeader.evaluate(element => element.scrollWidth <= element.clientWidth));

      const { x, y, width: handleWidth, height: handleHeight } = await handle.boundingBox();
      const start = { x: x + handleWidth / 2, y: y + handleHeight / 2 };
      if (touch) {
        const session = await page.context().newCDPSession(page);
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + 64, y: start.y }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await session.detach();
      } else {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await page.mouse.move(start.x + 64, start.y, { steps: 4 });
        await page.mouse.up();
      }
      assert.equal(await handle.getAttribute('aria-valuenow'), '304');
      assert.equal(await titleWidth(), initialTitleWidth + 64);
      if (!touch) {
        await handle.press('ArrowLeft');
        assert.equal(await titleWidth(), initialTitleWidth + 48);
      }
      await page.reload();
      await handle.waitFor();
      assert.equal(await titleWidth(), initialTitleWidth + (touch ? 64 : 48));
      await page.locator('#toggleDateEditBtn').click();
      assert.equal(await page.locator('#toggleDateEditBtn').getAttribute('aria-pressed'), 'true');
      assert.equal(await table.locator('[data-field=progress]').first().isEnabled(), true);
      const statusEditor = table.locator('tr[data-node-id="L1:src:Projets:1"] [data-field="status"]');
      const editorWidth = (await statusEditor.boundingBox()).width;
      await statusEditor.fill('En attente de validation par le comité de pilotage et les partenaires du projet avant le lancement officiel et la réunion de coordination de la semaine prochaine');
      assert.ok((await statusEditor.boundingBox()).width > editorWidth);
      await statusEditor.press('Escape');
      await page.locator('button[data-planning-mode=timeline]').click();
      assert.equal(await table.isVisible(), false);
      assert.equal(await timeline.isVisible(), true);
      assert.equal(await page.locator('#toggleDateEditBtn').getAttribute('aria-pressed'), 'true');
      const milestone = timeline.locator('.gantt-milestone[data-node-id^="L3:src:Taches:1"]').first();
      await milestone.waitFor();
      const taskTier = timeline.locator('.task-row[data-node-id^="L3:src:Taches:1"] .table-level-label').first();
      assert.equal(await taskTier.innerText(), 'N3');
      assert.equal(await taskTier.getAttribute('title'), 'Étape');
      const shape = await page.evaluate(() => {
        const node = document.querySelector('.gantt-milestone[data-node-id^="L3:src:Taches:1"]');
        const style = getComputedStyle(node);
        return { width: style.width, height: style.height, transform: new DOMMatrix(style.transform).a };
      });
      assert.equal(shape.width, '14px');
      assert.equal(shape.height, '14px');
      assert.ok(Math.abs(shape.transform - Math.SQRT1_2) < .001);
      const labelBackgrounds = await page.evaluate(() => [...document.querySelectorAll('.gantt-bar:has(.bar-progress) .bar-label.inside')]
        .map(label => getComputedStyle(label).backgroundColor));
      if (width === 1440) assert.ok(labelBackgrounds.length > 0);
      assert.ok(labelBackgrounds.every(color => color === 'rgba(0, 0, 0, 0)'));
      const heights = await page.evaluate(() => [...document.querySelectorAll('.gantt-bar')].map(bar => getComputedStyle(bar).height));
      assert.ok(heights.length > 0);
      assert.deepEqual([...new Set(heights)], ['18px']);
      await page.locator('.planning-display summary').click();
      await page.getByRole('button', { name: 'Masquer les libellés' }).click();
      assert.equal(await timeline.locator('.bar-label,.milestone-label').count(), 0);
      await page.getByRole('button', { name: 'Afficher les libellés' }).click();
      assert.ok(await timeline.locator('.bar-label,.milestone-label').count());
      await page.locator('.planning-display summary').click();
      if (touch) {
        await milestone.tap();
        await page.locator('#tooltip.touch-editor.visible').waitFor();
        await page.locator('[data-touch-close]').tap();
      }
      await page.locator('.planning-display summary').click();
      await page.waitForFunction(() => {
        const bounds = document.querySelector('.display-options').getBoundingClientRect();
        return bounds.width > 0 && bounds.left >= 0 && bounds.right <= innerWidth;
      });
      assert.equal(await page.locator('#colorFieldSelect').inputValue(), 'status');
      const streams = page.locator('#timelineLevels input[value="2"]');
      await streams.uncheck();
      assert.equal(await timeline.locator('.task-row.level-2').count(), 0);
      await milestone.waitFor();
      await streams.check();
      assert.ok(await timeline.locator('.task-row.level-2').count());
      await page.locator('#colorFieldSelect').selectOption('level');
      assert.equal(await page.locator('#colorFieldSelect').inputValue(), 'level');
      if (width === 1440) {
        await page.locator('#toggleDateEditBtn').click();
        await page.getByRole('link', { name: 'Notes et réunions' }).click();
        await page.waitForFunction(() => document.body?.dataset.currentView === 'notes');
        assert.equal(new URL(page.url()).hash, '');
        assert.deepEqual((await topBar()).map(line => line.replace(/\s+/g, '')), timelineHeader);
        assert.deepEqual(await topBarBounds(), timelineHeaderBounds);
        assert.ok(Math.abs(await commandRightGap()) < 1);
        assert.equal(await page.locator('.workspace-header').getByText('Projets, notes et actions').count(), 0);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS planning modes, aligned rows, compact levels, adaptive column widths, persistent title resize, labels, milestones and touch editing');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
