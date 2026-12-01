const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { make, setup } = require('./mentions-fixture.cjs');

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    for (const width of [1440, 768, 390]) {
      const fixture = make(true), phone = width === 390;
      for (const [kind, table, column] of [['streams', 'Chantiers', 'Projet'], ['tasks', 'Taches', 'Chantier']]) {
        const meta = fixture.meta.find(item => item.table === table && item.colId === column);
        meta.type = meta.type.replace('Ref:', 'RefList:');
        for (const row of fixture.data[kind]) row[column] = ['L', row[column]];
      }
      // Only a task has an implicit action in this fixture. Its existing explicit ancestors stay valid.
      Object.assign(fixture.data.actions[0], { Projet: 2, Chantier: 2, Tache: 2 });
      const page = await browser.newPage({ viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: width < 1000, isMobile: phone });
      const errors = [];
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://docs.getgrist.com/**', route => route.fulfill({ body: '' }));
      await page.addInitScript(setup, fixture);
      await page.goto(process.env.TEST_ORIGIN || 'http://127.0.0.1:8766/');
      await page.locator('#list [data-kind]').first().waitFor();
      if (phone) {
        await page.locator('#phoneNav summary').tap();
        await page.locator('#phoneNav [data-view=projects]').tap();
      }
      await page.locator('#editionButton').click();
      await page.locator('#list [data-fold-all=open]').click();
      const dialog = page.locator('#confirmParentsDialog'), save = page.locator('#save');
      const writeCount = () => page.evaluate(() => writes.length);
      const node = (kind, id) => page.locator(`#list [data-tree-kind=${kind}][data-tree-id="${id}"]`);
      const openLinks = (kind, id) => node(kind, id).first().locator(`:scope > .tree-row [data-move-kind=${kind}]`).click();
      async function pick(field, text) {
        await page.locator(`[data-search-for=${field}]`).fill(text);
        await page.getByRole('option', { name: new RegExp(text, 'i') }).click();
      }
      await openLinks('tasks', 2);
      await pick('Chantier', 'Dossier');
      await save.click();
      await dialog.getByRole('heading', { name: 'Confirmer les rattachements multiples' }).waitFor();
      assert.deepEqual(await dialog.locator('li').allTextContents(), ['Dossier', 'Chantier externe']);
      await dialog.getByRole('button', { name: 'Revenir au formulaire' }).click();
      assert.equal(await writeCount(), 0);
      assert.equal(await page.locator('#editForm').isVisible(), true);
      await save.click();
      await dialog.getByRole('button', { name: 'Confirmer et enregistrer' }).click();
      await page.locator('#editForm').waitFor({ state: 'hidden' });
      const task = await page.evaluate(() => testDb.data.tasks.find(row => row.id === 2));
      assert.deepEqual(task.Chantier, ['L', 1, 2]);
      assert.equal(await writeCount(), 1);
      assert.equal(await node('tasks', 2).count(), 2);
      assert.equal(await node('tasks', 2).locator('[data-drag-kind=tasks][data-drag-id="2"]').count(), 0);

      if (phone) await page.locator('#phoneBack').click();
      await openLinks('streams', 2);
      await pick('Projet', 'Auto-évaluation');
      await save.click();
      await dialog.getByRole('heading', { name: 'Confirmer les rattachements multiples' }).waitFor();
      assert.deepEqual(await dialog.locator('li').allTextContents(), ['Auto-évaluation Hcéres', 'Projet externe']);
      await dialog.getByRole('button', { name: 'Confirmer et enregistrer' }).click();
      await page.locator('#editForm').waitFor({ state: 'hidden' });
      assert.deepEqual(await page.evaluate(() => testDb.data.streams.find(row => row.id === 2).Projet), ['L', 1, 2]);
      assert.equal(await writeCount(), 2);
      assert.equal(await node('streams', 2).count(), 2);

      if (phone) await page.locator('#phoneBack').click();
      await openLinks('tasks', 2);
      await page.locator('#editForm [name=Titre]').fill('Tâche renommée');
      await save.click();
      await page.locator('#editForm').waitFor({ state: 'hidden' });
      assert.equal(await dialog.isVisible(), false);
      assert.equal(await writeCount(), 3);
      await page.locator('#detail button[data-removal=delete]:not([data-removal-kind])').click();
      await page.locator('#removalPreview').getByText(/rattaché à plusieurs parents/).waitFor();
      assert.equal(await page.locator('#removalSubmit').isDisabled(), true);
      await page.locator('#removalCancel').click();

      if (phone) await page.locator('#phoneBack').click();
      await openLinks('tasks', 2);
      await pick('Chantier', 'Aucun');
      await save.click();
      await dialog.getByRole('heading', { name: 'Confirmer le retrait des rattachements' }).waitFor();
      await dialog.getByRole('button', { name: 'Revenir au formulaire' }).click();
      assert.equal(await writeCount(), 3);
      await page.locator('#cancel').click();
      if (width === 1440) {
        await node('projects', 1).locator(':scope > .tree-row [data-kind=projects]').click();
        await page.locator('#detail [data-new=streams]').click();
        await page.locator('#editor [name=Titre]').fill('Nouveau chantier partagé');
        await pick('Projet', 'Projet externe');
        await save.click();
        await dialog.getByRole('heading', { name: 'Confirmer les rattachements multiples' }).waitFor();
        assert.equal(await writeCount(), 3);
        await dialog.getByRole('button', { name: 'Confirmer et enregistrer' }).click();
        await page.locator('#editor').waitFor({ state: 'hidden' });
        assert.deepEqual(await page.evaluate(() => testDb.data.streams.at(-1).Projet), ['L', 1, 2]);
        assert.equal(await writeCount(), 4);
        await node('projects', 2).locator(':scope > .tree-row [data-kind=projects]').click();
        await page.locator('#detail [data-project-timeline]').click();
        const timelineRows = await page.evaluate(() => window.projectTimelineBridge().docApi.fetchTable('Chantiers'));
        assert.ok(timelineRows.some(row => row.Titre === 'Nouveau chantier partagé' && row.__popupParent === 2));
        await page.locator('#timelineClose').click();
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS multiple task and workstream parents, explicit confirmation, cancel, shared rows and protected deletion on PC/tablet/mobile');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
