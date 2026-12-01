const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fixture = require('./mentions-fixture.cjs');

(async () => {
  const browser = await chromium.launch({ executablePath:'/usr/bin/chromium', args:['--no-sandbox'] });
  try {
    for (const width of [1440, 768, 390]) {
      const model = fixture.make(true);
      for (const field of ['Projet', 'Tache']) {
        const column = model.meta.find(c => c.table === 'Actions' && c.colId === field);
        column.type = column.type.replace('Ref:', 'RefList:');
        for (const action of model.data.actions) action[field] = ['L', ...(action[field] ? [action[field]] : [])];
      }
      // Simulate a previous preview mapping that still lists the obsolete column.
      model.meta.push({id:2200,parentId:5,table:'Actions',colId:'ProjetsAssocies',type:'RefList:Projets',isFormula:false});
      model.data.actions[0].ProjetsAssocies = ['L', 2];
      model.data.actions[0].Commentaire = 'Compte rendu :';
      if (width === 1440) model.meta.find(column => column.table === 'Actions' && column.colId === 'Commentaire').type = 'Any';
      const context = await browser.newContext({ viewport:{width,height:900}, screen:{width,height:900}, hasTouch:width<1000, isMobile:width===390 });
      await context.addInitScript(fixture.setup, model);
      await context.route('https://docs.getgrist.com/**', route => route.fulfill({body:''}));
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      async function view(name) {
        if (width === 390) {
          if (await page.locator('#phoneBack').isVisible()) await page.locator('#phoneBack').click();
          await page.locator('#phoneNav summary').tap();
          await page.locator('#phoneNav [data-view="'+name+'"]').tap();
        } else await page.locator('nav [data-view="'+name+'"]').click();
      }
      async function editAction() {
        await page.locator('#list > *').first().waitFor();
        if (width !== 390) await view('actions');
        await page.locator('#search').fill('Envoyer les invitations');
        await page.locator('#list [data-kind=actions][data-id="1"]').first().click();
        if (await page.locator('#editionButton').getAttribute('aria-pressed') !== 'true') await page.locator('#editionButton').click();
        await page.locator('#detail [data-edit]').click();
      }
      await page.goto(process.env.TEST_ORIGIN || 'http://127.0.0.1:8766/');
      if (width === 1440) {
        await page.locator('#list > *').first().waitFor();
        await page.locator('#mappingButton').click();
        assert.equal(await page.locator('#mapping select[data-map=actions][data-field=ProjetsAssocies]').count(), 0);
        await page.locator('#mappingButton').click();
      }
      await editAction();
      assert.equal(await page.locator('#editForm [name=ProjetsAssocies]').count(), 0);
      const comment = page.locator('#editForm [name=Commentaire]');
      assert.match(await comment.evaluate(el => el.nextElementSibling.innerText), /Tapez @ puis quelques lettres/);
      const menu = page.getByRole('listbox', {name:'Rattachements proposés'});
      async function choose(name) {
        const option = menu.getByRole('option', {name});
        if (width === 390) await option.tap();
        else await option.click();
        assert.equal(await comment.evaluate(el => el === document.activeElement), true);
      }
      assert.equal(await comment.inputValue(), 'Compte rendu :');
      await comment.press('End');
      await comment.pressSequentially('@P002');
      if (width === 1440) await comment.press('Enter');
      else await choose(/Projets — Projet externe/);
      await comment.pressSequentially('puis vérifier @externe');
      await choose(/Tâches — Tâche externe/);
      await comment.pressSequentially('avant vendredi.');
      assert.match(await comment.inputValue(), /@\[Projet externe\].*@\[.*Tâche externe\]/);
      assert.equal(await page.evaluate(() => writes.length), 0);
      if (width === 1440) {
        await page.reload();
        await editAction();
        await page.getByRole('button', {name:'Reprendre le brouillon',exact:true}).click();
        assert.match(await comment.inputValue(), /@\[Projet externe\]/);
        await page.evaluate(() => { window.loseAck = true; });
      }
      await page.locator('#save').click();
      if (width === 1440) {
        await page.locator('#editError').getByText(/Réponse réseau perdue/).waitFor();
        await page.locator('#save').click();
      }
      await page.locator('#editForm').waitFor({state:'hidden'});
      const result = await page.evaluate(() => ({row:testDb.data.actions[0], count:testDb.data.actions.length, writes}));
      assert.equal(result.count, 3);
      assert.equal(result.writes.length, 1);
      assert.deepEqual(result.row.Projet, ['L',1,2]);
      assert.deepEqual(result.row.Tache, ['L',1,2]);
      assert.deepEqual(result.row.ProjetsAssocies, ['L',2]);
      assert.equal(Object.hasOwn(result.writes[0][3], 'ProjetsAssocies'), false);
      assert.equal(result.row.PointOrigine, 1);
      assert.equal(result.row.Commentaire, 'Compte rendu : puis vérifier avant vendredi.');
      if (width === 390 && await page.locator('#phoneBack').isVisible()) await page.locator('#phoneBack').click();
      await page.locator('#search').fill('');
      await view('projects');
      await page.locator('#list [data-kind=projects][data-id="2"]').first().click();
      await page.locator('#detail [data-section-key$=":actions"] [data-kind=actions][data-id="1"]').waitFor();
      if (width === 1440) {
        await view('actions');
        await page.locator('#list [data-new="actions"]').first().click();
        await page.locator('#editor [name=Titre]').fill('Action transverse');
        assert.match(await comment.evaluate(el => el.nextElementSibling.innerText), /Tapez @ puis quelques lettres/);
        await comment.fill('Coordonner avec @externe');
        await choose(/Chantiers — Chantier externe/);
        await page.locator('#save').click();
        await page.locator('#editForm').waitFor({state:'hidden'});
        assert.equal(await page.evaluate(() => testDb.data.actions.at(-1).Chantier), 2);
        assert.deepEqual(await page.evaluate(() => testDb.data.actions.at(-1).Projet), ['L', 2]);
        await page.locator('#list [data-kind=actions][data-id="4"]').waitFor();
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
    for (const problem of ['missing-comment', 'wrong-reference', 'missing-reference']) {
      const model = fixture.make(true);
      if (problem === 'missing-comment')
        model.meta = model.meta.filter(column => column.table !== 'Actions' || column.colId !== 'Commentaire');
      if (problem === 'wrong-reference')
        model.meta.find(c => c.table === 'Actions' && c.colId === 'Projet').type = 'RefList:Chantiers';
      const context = await browser.newContext();
      await context.addInitScript(fixture.setup, model);
      await context.route('https://docs.getgrist.com/**', route => route.fulfill({body:''}));
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await page.goto(process.env.TEST_ORIGIN || 'http://127.0.0.1:8766/');
      await page.locator('#list > *').first().waitFor();
      await page.locator('nav [data-view=actions]').click();
      await page.locator('#editionButton').click();
      const help = page.locator('#editForm #actionMentionHelp');
      const expected = problem === 'missing-comment' ? /mappez Commentaire vers une colonne Texte/ :
        /mappez Projet, Chantier ou Tâche dans Actions vers une colonne Liste de références/;
      await page.locator('#list [data-new=actions]').click();
      await help.waitFor();
      assert.match(await help.innerText(), expected);
      await page.locator('#cancel').click();
      await page.locator('#search').fill('Envoyer les invitations');
      await page.locator('#list [data-kind=actions][data-id="1"]').first().click();
      await page.locator('#detail [data-edit]').click();
      await help.waitFor();
      assert.match(await help.innerText(), expected);
      if (problem !== 'missing-comment') {
        const comment = page.locator('#editForm [name=Commentaire]');
        assert.equal(await comment.getAttribute('aria-describedby'), 'actionMentionHelp');
        await comment.fill('Commentaire ordinaire');
        await page.locator('#save').click();
        await page.locator('#editForm').waitFor({state:'hidden'});
        assert.equal(await page.evaluate(() => testDb.data.actions[0].Commentaire), 'Commentaire ordinaire');
      }
      await context.close();
    }
    console.log('PASS inline action mentions, local recovery, idempotent retry, direct reference lists, obsolete mapping hidden and data retained, new action on PC/tablet/phone');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
