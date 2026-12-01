const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { make, setup } = require('./mentions-fixture.cjs');

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    for (const ambiguous of [false, true]) {
      const fixture = make(true);
      const type = (table, field, target, list = true) => {
        fixture.meta.find(column => column.table === table && column.colId === field).type = `${list ? 'RefList' : 'Ref'}:${target}`;
      };
      type('Taches', 'Chantier', 'Chantiers');
      type('Notes', 'Projet', 'Projets', !ambiguous);
      type('Actions', 'Projet', 'Projets');
      type('Actions', 'Chantier', 'Chantiers');
      type('Actions', 'Tache', 'Taches');
      fixture.data.tasks[0].Chantier = ['L', 1];
      fixture.data.tasks[1].Chantier = ambiguous ? ['L', 1, 2] : ['L', 2];
      fixture.data.notes[1] = { ...fixture.data.notes[1], Projet: ambiguous ? 0 : ['L'], Taches: ['L', 2] };
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const errors = [];
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://docs.getgrist.com/**', route => route.fulfill({ body: '' }));
      await page.addInitScript(setup, fixture);
      await page.goto(process.env.TEST_ORIGIN || 'http://127.0.0.1:8766/');
      await page.locator('#list [data-kind]').first().waitFor();
      await page.locator('header nav [data-view=notes]').click();
      await page.locator('#editionButton').click();
      await page.locator('#list [data-new=notes]').click();
      await page.locator('#editor [name=Titre]').fill('Réunion liée à une tâche');
      const tasks = page.locator('#editForm [data-search-for=Taches]');
      await tasks.fill('Tâche externe');
      await page.getByRole('option', { name: /Tâche externe/ }).click();
      await page.locator('#save').click();
      await page.locator('#editForm').waitFor({ state: 'hidden' });
      const { note } = await page.evaluate(() => ({ note: testDb.data.notes.at(-1) }));
      const expected = ambiguous ? ['L', 1, 2] : ['L', 2];
      assert.deepEqual(note.Taches, ['L', 2]);
      assert.deepEqual(note.Chantiers, expected);
      assert.deepEqual(note.Projet, ambiguous ? 0 : expected);

      await page.locator('#detail [data-edit]').click();
      await page.locator('#editForm [name=Contenu]').fill('Suivre cet élément @Tâche externe');
      await page.locator('.mention-menu').getByRole('option', { name: /Tâche externe/ }).click();
      await page.locator('#save').click();
      await page.locator('#editForm').waitFor({ state: 'hidden' });
      const point = await page.evaluate(() => testDb.data.points.at(-1));
      assert.deepEqual(point.Taches, ['L', 2]);
      assert.deepEqual(point.Chantiers, expected);
      assert.deepEqual(point.Projets, expected);

      await page.locator('#list [data-meeting-followup]').click();
      await page.locator('#meetingFollowupMode').selectOption('project');
      await page.locator('#meetingFollowupTarget').selectOption('2');
      await page.locator('#meetingFollowup').getByRole('heading', { name: /Réunion liée à une tâche/ }).waitFor();
      await page.locator('#meetingFollowup').getByRole('heading', { name: 'Suivre cet élément' }).waitFor();
      // The pre-existing meeting is found through its task even before any repair write.
      await page.locator('#meetingFollowup').getByRole('heading', { name: /Autre réunion/ }).waitFor();
      await page.locator('#meetingFollowupClose').click();

      await page.locator('header nav [data-view=actions]').click();
      await page.locator('#list [data-new=actions]').click();
      await page.locator('#editForm [name=Titre]').fill('Action liée à une tâche');
      await page.locator('#editForm [name=Commentaire]').fill('À vérifier @Tâche externe');
      await page.locator('.mention-menu').getByRole('option', { name: /Tâche externe/ }).click();
      await page.locator('#save').click();
      await page.locator('#editForm').waitFor({ state: 'hidden' });
      const action = await page.evaluate(() => testDb.data.actions.at(-1));
      assert.deepEqual(action.Tache, ['L', 2]);
      assert.deepEqual(action.Chantier, expected);
      assert.deepEqual(action.Projet, expected);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS ancestors for meetings, inline points and action mentions, including ambiguous single references and existing data');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
