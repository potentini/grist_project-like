const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { make, setup } = require('./mentions-fixture.cjs');

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    let configuredColumns;
    for (const width of [1440, 768, 390]) {
      const fixture = make(true), phone = width === 390;
      fixture.teamTable = 'Collaborateurs';
      fixture.loggedInEmail = 'moi@example.test';
      fixture.tables.push({ id: 7, tableId: 'Collaborateurs' });
      fixture.data.team = [{ id: 9, Prenom: 'Camille', Courriel: ' MOI@example.test ' }, { id: 10, Prenom: 'Lou', Courriel: 'lou@example.test' }];
      fixture.meta.find(m => m.table === 'Actions' && m.colId === 'Responsable').type = 'Ref:Collaborateurs';
      fixture.meta = fixture.meta.filter(m => m.table !== 'Notes' || m.colId !== 'Participants');
      if (width === 768) fixture.meta = fixture.meta.filter(m => m.table !== 'Points' || m.colId !== 'Titre');
      fixture.meta.push(
        { id: 2600, parentId: 7, table: 'Collaborateurs', colId: 'Courriel', type: 'Text' },
        { id: 2601, parentId: 7, table: 'Collaborateurs', colId: 'Prenom', type: 'Text' },
        { id: 2602, parentId: 4, table: 'Notes', colId: 'ParticipantsInternes', type: 'RefList:Collaborateurs' },
        { id: 2603, parentId: 4, table: 'Notes', colId: 'PointsReportes', type: 'RefList:Points' },
      );
      fixture.data.notes[1].Instance = 'Codir';
      fixture.data.notes[1].Date = '2099-12-01';
      if (phone) fixture.meta = configuredColumns;
      const page = await browser.newPage({ viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: width < 1000, isMobile: phone });
      const errors = [];
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://docs.getgrist.com/**', route => route.fulfill({ body: '' }));
      await page.addInitScript(setup, fixture);
      await page.goto(process.env.TEST_ORIGIN || 'http://127.0.0.1:8766/');
      await page.locator('#list [data-kind]').first().waitFor();
      if (!phone) {
        await page.locator('#mappingButton').click();
        const configure = page.getByRole('button', { name: 'Activer les valeurs par défaut du compte Grist' });
        await configure.click();
        await page.waitForFunction(() => document.getElementById('defaultsStatus')?.textContent);
        assert.match(await page.locator('#defaultsStatus').innerText(), /activées/);
        await configure.click();
        await page.locator('#defaultsStatus').getByText(/déjà actives/).waitFor();
        if (width === 1440) configuredColumns = await page.evaluate(() => testDb.meta);
        await page.locator('#mappingButton').click();
      }

      async function view(kind) {
        if (phone) {
          if (await page.locator('#phoneBack').isVisible()) await page.locator('#phoneBack').click();
          await page.locator('#phoneNav summary').tap();
          await page.locator(`#phoneNav [data-view=${kind}]`).tap();
        } else await page.locator(`nav [data-view=${kind}]`).click();
      }
      async function edition() {
        if (await page.locator('#editionButton').getAttribute('aria-pressed') !== 'true') await page.locator('#editionButton').click();
      }
      async function selectNote(id) {
        await view('notes');
        await page.locator(`#list [data-kind=notes][data-id="${id}"]`).click();
        await edition();
        await page.locator('#detail [data-edit]').click();
      }
      const notes = page.locator('#editForm [name=Contenu]');
      const todo = page.getByRole('option', { name: 'Créer une action', exact: true });
      await selectNote(1);
      await notes.fill('Relancer le prestataire !todo');
      await todo.waitFor();
      if (phone) await todo.tap(); else await notes.press('Enter');
      assert.match(await notes.inputValue(), /!\[Action\]/);
      assert.equal(await notes.evaluate(el => document.activeElement === el), true);
      if (phone) {
        const keep = await notes.inputValue();
        await notes.fill(keep + '\n\nÀ annuler !todo');
        await todo.tap();
        await notes.fill(keep + '\n\nInformation conservée.');
      }

      if (width === 1440) {
        await notes.fill(await notes.inputValue() + '\n\nConfirmer le calendrier @hceres');
        await page.getByRole('option', { name: /Projets — Auto-évaluation/ }).click();
        await notes.fill((await notes.inputValue()).trimEnd() + ' !todo');
        await todo.click();
        const draftText = await notes.inputValue();
        await notes.evaluate(el => {
          const at = el.value.lastIndexOf('![') + 2;
          el.setSelectionRange(at, at);
          el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
        await page.getByRole('option', { name: 'Modifier l’action', exact: true }).click();
        const details = page.getByRole('dialog', { name: 'Modifier l’action' });
        await details.getByLabel('Titre de l’action').fill('Confirmer avec la direction');
        await details.getByLabel('Responsable').selectOption('10');
        await details.getByLabel('Échéance').fill('2099-12-02');
        await details.getByRole('button', { name: 'Appliquer au brouillon' }).click();
        await notes.fill((await notes.inputValue()).trimEnd() + ' #Codir');
        await page.getByRole('option', { name: 'Instance à venir…', exact: true }).click();
        await page.getByRole('button', { name: 'Préparer une nouvelle séance…' }).click();
        await page.getByRole('button', { name: 'Préparer la séance', exact: true }).click();
        assert.ok((await notes.inputValue()).startsWith(draftText.trimEnd()));
        await page.reload();
        await selectNote(1);
        await page.getByRole('button', { name: 'Reprendre le brouillon' }).click();
        assert.equal((await notes.inputValue()).match(/!\[Action/g).length, 2);
        assert.equal(await page.evaluate(() => writes.length), 0);
        await page.evaluate(() => { window.loseAck = true; });
      }
      await page.locator('#save').click();
      if (width === 1440) {
        await page.locator('#editError').getByText(/Réponse réseau perdue/).waitFor();
        await page.locator('#save').click();
      }
      await page.locator('#editForm').waitFor({ state: 'hidden' });
      const { data, batches } = await page.evaluate(() => ({ data: testDb.data, batches }));
      const first = data.actions.find(action => action.Titre === 'Relancer le prestataire');
      assert.equal(first.Responsable, 9);
      assert.equal(first.NoteOrigine, 1);
      assert.equal(first.PointOrigine, undefined);
      assert.equal(first.Commentaire, 'Relancer le prestataire');
      assert.match(data.notes[0].Contenu, /Relancer le prestataire/);
      assert.doesNotMatch(data.notes[0].Contenu, /!\[/);
      if (phone) assert.equal(data.actions.some(action => action.Titre === 'À annuler'), false);
      if (width === 1440) {
        assert.equal(batches.length, 1);
        const second = data.actions.find(action => action.Titre === 'Confirmer avec la direction');
        assert.equal(second.Responsable, 10);
        assert.equal(second.NoteOrigine, 1);
        assert.equal(second.PointOrigine, 2);
        assert.equal(second.DateFin, Date.parse('2099-12-02') / 1000);
        assert.equal(data.actions.filter(action => action.Titre === first.Titre).length, 1);
        assert.deepEqual(data.notes.at(-1).ParticipantsInternes, ['L', 9]);
        assert.deepEqual(data.notes.at(-1).PointsReportes, ['L', 2]);
        assert.match(data.notes[0].Contenu, /Confirmer le calendrier/);

        await view('actions');
        await page.locator('#list [data-new=actions]').click();
        await page.locator('#editor [name=Titre]').fill('Action classique');
        await page.locator('#save').click();
        await page.locator('#editor').waitFor({ state: 'hidden' });
        assert.equal(await page.evaluate(() => testDb.data.actions.at(-1).Responsable), 9);

        await view('notes');
        await page.locator('#list [data-new=notes]').click();
        await page.locator('#editor [name=Titre]').fill('Réunion classique');
        const participants = page.locator('#editor [data-search-for=ParticipantsInternes]');
        await participants.fill('Lou');
        await page.getByRole('option', { name: /Lou/ }).click();
        assert.deepEqual(await page.locator('#editor [name=ParticipantsInternes]').evaluate(el => [...el.selectedOptions].map(option => option.value)), ['10']);
        await page.locator('#save').click();
        await page.locator('#editor').waitFor({ state: 'hidden' });
        const meeting = await page.evaluate(() => testDb.data.notes.at(-1));
        assert.deepEqual(meeting.ParticipantsInternes, ['L', 10, 9], JSON.stringify(meeting));
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS !todo, provenance, defaults, draft recovery and safe retry on PC/tablet/mobile');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
