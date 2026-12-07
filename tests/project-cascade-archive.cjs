const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./mentions-fixture.cjs");

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const cascade of [false, true]) {
      const model = fixture.make(true);
      for (const table of model.tables.filter(table => [1, 2, 3, 5].includes(table.id)))
        model.meta.push({ id: 7000 + table.id, parentId: table.id, table: table.tableId, colId: "Archive", type: "Bool", isFormula: false });
      model.meta.find(col => col.table === "Chantiers" && col.colId === "Projet").type = "RefList:Projets";
      model.meta.find(col => col.table === "Taches" && col.colId === "Chantier").type = "RefList:Chantiers";
      model.data.streams = [
        { ...model.data.streams[0], id: 1, Projet: ["L", 1] },
        { ...model.data.streams[1], id: 2, Projet: ["L", 1, 2] },
      ];
      model.data.tasks = [
        { ...model.data.tasks[0], id: 1, Chantier: ["L", 1] },
        { ...model.data.tasks[1], id: 2, Chantier: ["L", 1, 2] },
      ];
      model.data.actions = [
        { id: 1, Titre: "Action exclusive", Projet: 1, Chantier: 1, Tache: 1 },
        { id: 2, Titre: "Action de la tâche partagée", Projet: 1, Chantier: 1, Tache: 2 },
        { id: 3, Titre: "Action de l’autre projet", Projet: 2 },
        { id: 4, Titre: "Action avec réunion externe", Projet: 1, NoteOrigine: 2 },
      ];
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      page.setDefaultTimeout(7500);
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(fixture.setup, model);
      await page.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:8932/");
      await page.locator('#list [data-fold-all="open"]').click();
      await page.locator("#editionButton").click();
      await page.locator('#list .item[data-kind="streams"][data-id="1"]').first().click();
      assert.equal(await page.locator('#detail [data-removal="archive"]').count(), 0);
      await page.locator('#list .item[data-kind="projects"][data-id="1"]').click();
      await page.locator('#detail [data-removal="archive"]').click();
      await page.locator("#removalSubmit").waitFor();
      const option = page.locator("#archiveDescendants");
      await option.waitFor();
      assert.equal(await option.isChecked(), false);
      assert.match(await page.locator("#archiveDescendantsOption").innerText(), /\(3\)/);
      if (cascade) {
        await option.check();
        await page.evaluate(() => { testDb.data.streams[0].Projet = ["L", 1, 2]; });
        await page.locator("#removalConfirm").check();
        await page.locator("#removalSubmit").click();
        await page.locator("#removalError").getByText(/Les sous-éléments concernés ont changé/).waitFor();
        assert.equal(await page.evaluate(() => writes.length), 0);
        await page.evaluate(() => { testDb.data.streams[0].Projet = ["L", 1]; });
      }
      await page.locator("#removalConfirm").check();
      await page.locator("#removalSubmit").click();
      await page.locator("#removalDialog").waitFor({ state: "hidden" });
      const archived = await page.evaluate(() => Object.fromEntries(
        ["projects", "streams", "tasks", "actions", "notes", "points"].map(kind => [kind,
          testDb.data[kind].filter(row => row.Archive).map(row => row.id)]),
      ));
      assert.deepEqual(archived, {
        projects: [1], streams: cascade ? [1] : [], tasks: cascade ? [1] : [],
        actions: cascade ? [1] : [], notes: [], points: [],
      });
      assert.equal(await page.evaluate(() => batches.length), 1);
      if (cascade) {
        await page.locator("#showArchived").check();
        await page.locator('#list .item[data-kind="projects"][data-id="1"]').first().click();
        await page.locator('#detail [data-removal="restore"]').click();
        await option.waitFor();
        assert.match(await page.locator("#archiveDescendantsOption").innerText(), /y compris ceux archivés auparavant/);
        await option.check();
        await page.locator("#removalConfirm").check();
        await page.locator("#removalSubmit").click();
        await page.locator("#removalDialog").waitFor({ state: "hidden" });
        assert.deepEqual(await page.evaluate(() => ["projects", "streams", "tasks", "actions"].map(kind =>
          testDb.data[kind].filter(row => row.Archive).map(row => row.id))), [[], [], [], []]);
        assert.equal(await page.evaluate(() => batches.length), 2);
      }
      await page.close();
    }
    console.log("PASS project-only archive, optional cascade, shared paths and external meeting protection");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
