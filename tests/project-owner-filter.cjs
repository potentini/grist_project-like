const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./mentions-fixture.cjs");

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const width of [1440, 768, 390]) {
      const phone = width === 390;
      const model = fixture.make(true);
      model.persistOptions = true;
      model.data.projects = [
        { id: 1, Titre: "Projet de Camille", Responsable: "Camille" },
        { id: 2, Titre: "Autre projet", Responsable: "Morgan" },
        { id: 3, Titre: "Projet sans résultat", Responsable: "Morgan" },
      ];
      model.data.streams = [
        { id: 1, Titre: "Chantier de Camille dans son projet", Responsable: "Camille", Projet: 1 },
        { id: 2, Titre: "Chantier de Camille dans un autre projet", Responsable: "Camille", Projet: 2 },
        { id: 3, Titre: "Chantier de Morgan", Responsable: "Morgan", Projet: 2 },
      ];
      model.data.tasks = [
        { id: 1, Titre: "Tâche dans le projet de Camille", Responsable: "Camille", Chantier: 1 },
        { id: 2, Titre: "Tâche dans le chantier de Camille", Responsable: "Camille", Chantier: 2 },
        { id: 3, Titre: "Tâche seule de Camille", Responsable: "Camille", Chantier: 3 },
        { id: 4, Titre: "Tâche associée de Morgan", Responsable: "Morgan", Chantier: 1 },
      ];
      model.data.notes = [{ id: 1, Titre: "Réunion du projet", Responsable: "Camille", Projet: 2 }];
      model.data.points = [{ id: 1, Titre: "Point du projet", Projets: ["L", 2], NoteOrigine: 1 }];
      model.data.actions = [
        { id: 1, Titre: "Action rattachée de Camille", Responsable: "Camille", Projet: 2 },
        { id: 2, Titre: "Action autonome de Camille", Responsable: "Camille" },
        { id: 3, Titre: "Action issue de la réunion", Responsable: "Camille", NoteOrigine: 1 },
        { id: 4, Titre: "Action sur la tâche de Camille", Responsable: "Camille", Tache: 3 },
      ];
      const page = await browser.newPage({
        viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: width < 1000, isMobile: phone,
      });
      const errors = [];
      page.setDefaultTimeout(10000);
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(fixture.setup, model);
      await page.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:8918/");
      await page.locator("#list > *").first().waitFor();
      if (phone) {
        await page.locator("#phoneNav summary").tap();
        await page.locator('#phoneNav [data-view="projects"]').tap();
      }
      await page.locator('#list [data-kind=projects][data-id="1"]').waitFor();
      const picker = page.locator("#ownerFilter").locator("..").locator(".quick-picker");
      const search = picker.locator(".quick-search");
      if (phone && !await search.isVisible()) await page.locator("#phoneFilters").tap();
      await search.fill("Camille");
      await picker.getByRole("option", { name: "☐ Camille", exact: true }).click();
      await search.press("Escape");
      const group = kind => page.locator(`#list [data-owner-group=${kind}]`);
      const cards = async (container, matched = false) => container.locator(`${matched ? "[data-owner-match] > " : ""}.item`)
        .evaluateAll(rows => rows.map(row => row.dataset.kind + ":" + row.dataset.id));
      assert.deepEqual(await page.locator("#list [data-owner-group]").evaluateAll(groups => groups.map(group => group.dataset.ownerGroup)),
        ["projects", "streams", "tasks", "actions"]);
      assert.deepEqual(await cards(group("projects")), ["projects:1", "streams:1", "tasks:1"]);
      assert.deepEqual(await cards(group("streams")), ["projects:2", "streams:2", "tasks:2"]);
      assert.deepEqual(await cards(group("tasks")), ["projects:2", "streams:3", "tasks:3", "actions:4"]);
      assert.deepEqual(await cards(group("actions")), ["projects:2", "actions:1"]);
      assert.deepEqual(await cards(group("streams"), true), ["streams:2", "tasks:2"]);
      assert.deepEqual(await cards(group("tasks"), true), ["tasks:3", "actions:4"]);
      await group("tasks").locator('[data-kind=tasks][data-id="3"]').waitFor();
      const fold = group("tasks").locator('[data-fold="left-owner-tasks:projects:2"]');
      await fold.click();
      assert.equal(await fold.getAttribute("aria-expanded"), "false");
      if (width === 1440) {
        await page.waitForFunction(async () => (await grist.getOption("workspaceAdvancedFiltersV1"))?.basic.byView.projects?.ownerFilter.includes("Camille"));
        await page.waitForFunction(() => Object.keys(sessionStorage).some(key =>
          key.startsWith("grist-project-like:location:") && JSON.parse(sessionStorage.getItem(key))?.ownerFolded?.length));
        await page.reload();
        await fold.waitFor();
        assert.equal(await fold.getAttribute("aria-expanded"), "false");
      }
      await fold.click();
      assert.equal(await fold.getAttribute("aria-expanded"), "true");
      await page.locator("#editionButton").click();
      assert.deepEqual(await cards(group("projects")), ["projects:1", "streams:1", "tasks:1"]);
      assert.equal(await page.locator('#list [data-kind=projects][data-id="3"]').count(), 0);
      assert.equal(await page.locator('#list [data-kind=tasks][data-id="4"]').count(), 0);
      assert.equal(await page.evaluate(() => writes.length), 0);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("PASS owner groups and context, linked actions, highlights and fold state on desktop/tablet/phone");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
