const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./mentions-fixture.cjs");

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  const origin = new URL(process.env.TEST_ORIGIN || "http://127.0.0.1:8924/");
  try {
    for (const width of [1440, 768, 390]) {
      const phone = width === 390;
      const model = fixture.make(true);
      model.data.tasks[0].DateDebut = "";
      model.data.tasks[0].DateFin = "2099-12-10";
      model.data.tasks[0].Avancement = 25;
      model.data.notes[0].Projet = 1;
      model.data.points.push({ id: 2, Titre: "Point sans réunion visible", Projets: ["L", 1], NoteOrigine: 99 });
      model.meta.push({ id: 2400, parentId: 5, table: "Actions", colId: "DateDebut", type: "Text", isFormula: false });
      Object.assign(model.data.actions[0], { DateDebut: "2099-12-01", DateFin: "2099-12-10", Projet: 1, Chantier: 1, Tache: 1, Statut: "En cours" });
      model.data.actions.push({ ...model.data.actions[0], id: 8, Titre: "Deuxième action" });
      const page = await browser.newPage({ viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: width < 1000, isMobile: phone });
      const errors = [];
      page.setDefaultTimeout(7500);
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(fixture.setup, model);
      await page.goto(origin.href);
      await page.locator("#list > *").first().waitFor();
      if (phone) {
        await page.locator("#phoneNav summary").tap();
        await page.locator('#phoneNav [data-view="projects"]').tap();
      }
      await page.locator('#list .item[data-kind="projects"][data-id="1"]').first().click();
      const detail = page.locator("#detail");
      const sections = detail.locator(":scope > details[data-section-key]");
      assert.deepEqual(await sections.locator("summary").allTextContents(), [
        "Éléments dépendants", "Actions associées", "Réunions et points de discussion",
      ]);
      const deps = sections.nth(0), actions = sections.nth(1), meetings = sections.nth(2);
      const projectTimeline = detail.locator(".detail-navigation nav [data-project-timeline]");
      assert.equal(await projectTimeline.isVisible(), !phone);
      assert.equal(await deps.getByRole("button", { name: /Déplier Dossier/ }).getAttribute("aria-expanded"), "false");
      assert.equal(await deps.locator('.item[data-kind="actions"]').count(), 0);
      assert.equal(await actions.evaluate(el => el.open), false);
      assert.equal(await meetings.evaluate(el => el.open), false);
      await actions.locator("summary").click();
      await meetings.locator("summary").click();
      await actions.locator('.item[data-kind="actions"][data-id="1"]').waitFor();
      await meetings.locator('.item[data-kind="notes"][data-id="1"]').waitFor();
      await meetings.locator('.item[data-kind="points"][data-id="1"]').waitFor();
      assert.equal(await meetings.locator('.item[data-kind="points"][data-id="1"]').count(), 1);
      const point = meetings.locator('[data-tree-kind="points"][data-tree-id="1"]');
      const reading = point.locator(".meeting-point-reading");
      assert.equal(await reading.isVisible(), false);
      await point.locator("[data-fold]").first().click();
      await reading.getByText("Échanges initiaux", { exact: true }).waitFor();
      await reading.getByText("Décision conservée", { exact: true }).waitFor();
      await meetings.getByText("Point sans réunion visible", { exact: true }).waitFor();
      if (!phone) {
        await detail.evaluate(el => { el.style.maxHeight = "330px"; });
        const sticky = detail.locator(".detail-navigation");
        const top = (await sticky.boundingBox()).y;
        await meetings.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.getElementById("detail").scrollTop > 0);
        const scrolledTop = (await sticky.boundingBox()).y;
        assert.ok(Math.abs(scrolledTop - top) <= 20);
        await projectTimeline.click();
        const popup = page.frameLocator("#timelineFrame");
        const square = popup.locator('.gantt-action[data-node-id="L4:src:Actions:1"]');
        const diamond = popup.locator('.gantt-milestone[data-node-id="L3:src:Taches:1"]');
        await square.waitFor();
        await diamond.waitFor();
        assert.equal(await square.evaluate(el => el.style.left), await diamond.evaluate(el => el.style.left));
        assert.ok((await square.boundingBox()).width < (await diamond.boundingBox()).width);
        assert.equal(await square.evaluate(el => {
          const index = [...document.querySelectorAll("#taskList .task-row")].findIndex(row => row.dataset.nodeId === el.dataset.nodeId);
          const row = document.querySelectorAll(".grid-row")[index].getBoundingClientRect();
          const rect = el.getBoundingClientRect();
          return Math.abs(row.top + row.height / 2 - rect.top - rect.height / 2) < 1;
        }), true);
        await popup.locator(".planning-display summary").click();
        assert.equal(await popup.locator(".planning-display #expandAllBtn").count(), 0);
        const labels = popup.locator(".planning-display #toggleLabelsBtn");
        await labels.click();
        assert.equal(await popup.locator(".milestone-label").count(), 0);
        await labels.click();
        const grouping = popup.locator("#groupChildrenBtn");
        assert.match(await grouping.innerText(), /Action/);
        await grouping.click();
        await popup.locator(".compact-row.level-4").first().waitFor();
        await grouping.click();
        const level = number => popup.locator(`#timelineLevels input[value="${number}"]`);
        await level(4).uncheck();
        assert.equal(await square.count(), 0);
        assert.match(await grouping.innerText(), /Tâche/);
        await level(2).uncheck();
        assert.equal(await popup.locator('.task-row.level-2').count(), 0);
        assert.equal(await diamond.count(), 1);
        await level(4).check();
        await square.waitFor();
        await popup.locator("#popupTableToggle").click();
        assert.equal(await popup.locator("tr.level-2").count(), 0);
        assert.equal(await popup.locator("tr.level-3").count(), 1);
        await page.locator("#timelineClose").click();
        await projectTimeline.click();
        await square.waitFor();
        await popup.locator(".planning-display summary").click();
        assert.equal(await level(2).isChecked(), false);
        await page.locator("#timelineClose").click();
      }
      await deps.getByRole("button", { name: /Déplier Dossier/ }).click();
      await deps.locator('.item[data-kind="tasks"][data-id="1"]').click();
      await detail.locator('.detail-properties [data-parent-level="projects"]').getByText("Auto-évaluation Hcéres", { exact: true }).waitFor();
      await detail.locator('.detail-properties [data-parent-level="streams"]').getByText("Dossier", { exact: true }).waitFor();
      await detail.locator('.detail-properties [data-slot="Avancement"] progress').waitFor();
      await page.locator("#editionButton").click();
      await detail.locator("[data-edit]").click();
      assert.equal(await detail.locator('#editForm [name="Chantier"]').count(), 0);
      await detail.locator('#editForm .detail-properties [name="Avancement"]').waitFor();
      await detail.locator("#cancel").click();
      assert.deepEqual(errors, []);
      assert.deepEqual(await page.evaluate(() => writes), []);
      await page.close();
    }
    console.log("PASS follow-up hierarchy and sections, read-only parents, sticky timeline control, centered action squares, and level filters");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
