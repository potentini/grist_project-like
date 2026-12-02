const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./mentions-fixture.cjs");

const model = fixture.make(true);
model.teamTable = "Equipe";
model.tables.push({ id: 7, tableId: "Equipe", label: "Équipe" });
model.data.team = [{ id: 101, Prenom: "Camille" }, { id: 102, Prenom: "Léa" }];
model.meta.push({ id: 2200, parentId: 7, table: "Equipe", colId: "Prenom", label: "Prénom", type: "Text" });
for (const [index, kind] of ["projects", "streams", "tasks", "notes", "actions"].entries()) {
  const table = model.tables[index];
  const column = model.meta.find(col => col.parentId === table.id && col.colId === "Responsable") ||
    { id: 2210 + index, parentId: table.id, table: table.tableId, colId: "Responsable", label: "Responsable" };
  if (!model.meta.includes(column)) model.meta.push(column);
  column.type = "Ref:Equipe";
  model.data[kind].forEach(row => { row.Responsable = 102; });
}
Object.assign(model.data.projects[0], { Responsable: 101 });
Object.assign(model.data.tasks[0], { DateFin: "2026-01-02", Avancement: 0.25, Statut: "En cours" });
Object.assign(model.data.tasks[1], { Responsable: 101, DateFin: "2026-12-29", Statut: "À faire" });
const taskProgress = model.meta.find(col => col.parentId === 3 && col.colId === "Avancement");
if (!taskProgress) model.meta.push({ id: 2231, parentId: 3, table: "Taches", colId: "Avancement", label: "Avancement", type: "Numeric" });
Object.assign(model.data.notes[1], { Participants: ["L", 101] });
const participants = model.meta.find(col => col.parentId === 4 && col.colId === "Participants");
participants.type = "RefList:Equipe";
model.data.points.push({ ...model.data.points[0], id: 2, Titre: "Point isolé du Codir", NoteOrigine: 2 });
model.data.actions.push({ ...model.data.actions[0], id: 99, Titre: "Action issue du Codir", Responsable: 101, NoteOrigine: 2, PointOrigine: 0, Projet: 0, Chantier: 0, Tache: 0, DateFin: "2026-12-30" });

for (let id = 200; id < 220; id++) {
  model.data.actions.push({ id, Titre: "Action de suivi " + id, Responsable: 101, Statut: "À faire" });
}
model.meta.push({ id: 2232, parentId: 4, table: "Notes", colId: "ActionsReferencees", label: "Actions", type: "RefList:Actions" });
model.data.notes[1].ActionsReferencees = ["L", 99];
model.tables.push({ id: 8, tableId: "Suivi_Identite" });
model.meta.push({ id: 2230, parentId: 8, table: "Suivi_Identite", colId: "Collaborateur", type: "Ref:Equipe" });
model.identity = {
  owner: [{ id: 1, Collaborateur: 0 }, { id: 2, Collaborateur: 101 }],
  camille: [{ id: 1, Collaborateur: 101 }],
  lea: [{ id: 2, Collaborateur: 102 }],
  ambiguous: [{ id: 1, Collaborateur: 101 }, { id: 2, Collaborateur: 102 }],
};
(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    const origin = new URL(process.env.TEST_ORIGIN || "http://127.0.0.1:8766/");
    for (const [width, height] of [[1440, 900], [768, 900], [320, 740], [390, 900], [844, 390]]) {
      const touch = width !== 1440;
      const phone = Math.min(width, height) < 600;
      const page = await browser.newPage({ viewport: { width, height }, screen: { width, height }, hasTouch: touch, isMobile: phone });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(fixture.setup, model);
      await page.goto(origin.href);
      await page.locator("#list > *").first().waitFor();
      const navigation = page.locator(".workspace-header > nav > *");
      assert.deepEqual((await navigation.allTextContents()).slice(-3), ["À faire", "Me concernant", "Table / Timeline"]);
      const timelineLink = navigation.getByText("Table / Timeline", { exact: true });
      assert.equal(await timelineLink.isVisible(), !phone);
      if (phone) {
        assert.equal(await page.locator(".workspace-header").isVisible(), false);
        const tools = page.locator(".workspace-phone-tools");
        const bounds = await tools.locator(":scope > details, :scope > button").evaluateAll(nodes =>
          nodes.map(node => {
            const rect = node.getBoundingClientRect();
            return [Math.round(rect.top + rect.height / 2), rect.right];
          }));
        assert.equal(bounds.length, 4);
        assert.equal(new Set(bounds.map(([center]) => center)).size, 1);
        assert.ok(bounds.every(([, right]) => right <= width));
        const phoneNav = tools.locator("#phoneNav");
        await phoneNav.locator("summary").tap();
        assert.deepEqual(await phoneNav.locator("button").allTextContents(),
          ["Projets", "Chantiers", "Notes et réunions", "À faire", "Me concernant"]);
        await phoneNav.locator('[data-view="projects"]').tap();
      } else {
        assert.equal(await page.locator(".workspace-header > .workspace-commands > #editionButton").isVisible(), true);
        await page.locator('.workspace-header [data-view="projects"]').click();
      }
      await page.locator('#list [data-kind="projects"]').first().click();
      const projectTimeline = page.locator("[data-project-timeline]");
      assert.equal(await projectTimeline.isVisible(), !phone);
      if (phone) {
        const url = page.url();
        await projectTimeline.evaluate(button => button.click());
        assert.equal(await page.locator("#projectTimeline").evaluate(dialog => dialog.open), false);
        await timelineLink.evaluate(link => link.click());
        assert.equal(page.url(), url);
      } else {
        await projectTimeline.click();
        await page.locator("#projectTimeline").waitFor();
        await page.locator("#timelineClose").click();
      }
      if (phone) {
        await page.locator("#phoneNav summary").tap();
        await page.locator("[data-phone-personal]").tap();
        assert.equal(await page.locator("#phoneViewLabel").innerText(), "Me concernant");
        assert.equal(await page.locator(".workspace-phone-tools #editionButton").isVisible(), true);
      } else await page.locator("#personalViewButton").click();
      await page.locator("#personalMember").selectOption("101");
      const panel = page.locator("#personalView");
      assert.match(await panel.locator(".personal-group").first().innerText(), /Tâche externe/);
      assert.match(await panel.locator(".personal-group").last().innerText(), /Léa/);
      const personalTabs = panel.locator(".personal-tabs button");
      assert.equal(await personalTabs.count(), 4);
      const positions = await personalTabs.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().top));
      assert.equal(new Set(positions).size, 1);
      const lastTab = await personalTabs.last().boundingBox();
      assert.ok(lastTab.x + lastTab.width <= width);
      assert.equal(await panel.locator(".personal-tab-extra").isVisible(), !phone);
      if (phone) assert.ok((await panel.locator(".personal-heading").boundingBox()).height <= 42);
      const mine = panel.locator('[data-due-group="mine"]');
      const scope = panel.locator('[data-due-group="scope"]');
      const scopedTask = scope.locator('[data-personal-kind="tasks"][data-personal-id="1"]');
      assert.equal(await mine.isVisible(), true);
      assert.equal(await scope.isVisible(), !phone);
      if (phone) {
        await panel.getByRole("button", { name: /Mon périmètre/ }).tap();
        assert.equal(await mine.isVisible(), false);
        assert.equal(await scope.isVisible(), true);
        await panel.getByRole("button", { name: /À moi/ }).tap();
      }
      const ownTask = mine.locator('[data-personal-kind="tasks"][data-personal-id="2"]');
      await ownTask.locator("summary").click();
      assert.match(await ownTask.locator("dl").innerText(), /Responsable\s+Vous/);
      assert.match(await ownTask.locator("dl").innerText(), /Projet externe.*Chantier externe/s);
      if (phone) await panel.getByRole("button", { name: /Mon périmètre/ }).tap();
      await scopedTask.locator("summary").click();
      assert.match(await scopedTask.locator("dl").innerText(), /Léa.*25 %/s);
      assert.equal(await scopedTask.locator("[data-quick-field]").count(), 0);
      await page.locator("#editionButton").click();
      await scopedTask.getByRole("button", { name: "Avancement", exact: true }).click();
      await page.locator("#quickUpdateDialog").getByRole("button", { name: "50 %", exact: true }).click();
      await scopedTask.locator("dl").getByText("50 %").waitFor();
      await scopedTask.getByRole("button", { name: "Statut", exact: true }).click();
      await page.locator("#quickUpdateDialog").getByRole("button", { name: "À faire", exact: true }).click();
      await scopedTask.locator("dl").getByText("À faire", { exact: true }).waitFor();
      assert.equal(await scopedTask.evaluate(card => card.open), true);
      if (phone) {
        await scopedTask.getByRole("button", { name: "Ouvrir la fiche" }).click();
        await page.locator("#detail h2").waitFor();
        await page.locator("#phoneBack").click();
        assert.equal(await scope.isVisible(), true);
        assert.equal(await mine.isVisible(), false);
        assert.equal(await scopedTask.evaluate(card => card.open), true);
      }
      await panel.getByRole("button", { name: "Projets", exact: true }).click();
      assert.equal(await panel.locator('[data-personal-kind="tasks"]').count(), 2);
      assert.match(await panel.locator('[data-personal-kind="projects"][data-personal-id="2"] > summary').innerText(), /Chemin de rattachement/);
      await panel.getByRole("button", { name: "Réunions et points" }).click();
      assert.equal(await panel.locator('[data-personal-kind="notes"]').count(), 1);
      assert.match(await panel.locator('[data-personal-kind="points"][data-personal-id="2"] > summary').innerText(), /Point isolé.*Issu de Autre réunion/s);
      assert.equal(await panel.locator('[data-personal-kind="notes"][data-personal-id="2"]').count(), 0);
      await panel.getByRole("button", { name: "Actions", exact: true }).click();
      assert.match(await panel.locator('[data-personal-id="99"] > summary').innerText(), /Action issue du Codir.*Issu de Autre réunion/s);
      const lastAction = panel.locator('[data-personal-kind="actions"][data-personal-id="219"]');
      const otherAction = panel.locator('[data-personal-kind="actions"][data-personal-id="209"]');
      await otherAction.locator("summary").click();
      await lastAction.locator("summary").click();
      const lastOpen = lastAction.getByRole("button", { name: "Ouvrir la fiche" });
      await lastOpen.scrollIntoViewIfNeeded();
      const scroll = await panel.evaluate(element => element.scrollTop);
      assert.ok(scroll > 100);
      await lastOpen.click();
      await page.getByRole("heading", { name: "Action de suivi 219", exact: true }).waitFor();
      await page.locator('#detail [data-history="back"]').click();
      assert.equal(await panel.locator('[data-personal-tab="actions"]').getAttribute("aria-pressed"), "true");
      assert.equal(await otherAction.evaluate(card => card.open), true);
      assert.equal(await lastAction.evaluate(card => card.open), true);
      assert.equal(await panel.evaluate(element => element.scrollTop), scroll);
      assert.equal(await lastOpen.evaluate(button => button === document.activeElement), true);
      if (width === 1440) {
        await lastOpen.click();
        await page.locator("#personalViewButton").click();
        assert.equal(await panel.evaluate(element => element.scrollTop), scroll);
      }
      const standalone = panel.locator('[data-personal-kind="actions"][data-personal-id="99"]');
      await standalone.locator("summary").click();
      await standalone.getByRole("button", { name: "Supprimer", exact: true }).click();
      await page.locator("#removalPreview").getByText("Action issue du Codir", { exact: true }).waitFor();
      assert.match(await page.locator("#removalPreview").innerText(), /Seul le parent direct/);
      assert.equal(await page.locator("#removalConfirm").isChecked(), false);
      await page.locator("#removalSubmit").click();
      assert.equal(await page.locator("#removalDialog").isVisible(), true);
      if (width === 1440) {
        await page.locator("#removalConfirm").check();
        await page.locator("#removalSubmit").click();
        await standalone.waitFor({ state: "detached" });
        assert.ok(await page.evaluate(() => writes.some(([op, table, id]) => op === "RemoveRecord" && table === "Actions" && id === 99)));
        assert.deepEqual(await page.evaluate(() => batches.at(-1)), [
          ["UpdateRecord", "Notes", 2, { ActionsReferencees: ["L"] }],
          ["RemoveRecord", "Actions", 99],
        ]);
      } else {
        await page.locator("#removalCancel").click();
        assert.equal(await standalone.isVisible(), true);
      }
      if (phone) {
        await page.goto(new URL("index.html#view=personal", origin).href);
      } else {
        const classicLabels = await navigation.allTextContents();
        await timelineLink.click();
        await navigation.getByText("Me concernant", { exact: true }).waitFor();
        assert.deepEqual(await navigation.allTextContents(), classicLabels);
        await navigation.getByText("Me concernant", { exact: true }).click();
      }
      await page.locator("#personalMember").waitFor();
      assert.equal(await page.locator("#personalMember").inputValue(), "101");
      if (width === 1440) {
        const ownerUrl = new URL("index.html?identity=owner#view=personal", origin).href;
        await page.goto(ownerUrl);
        const picker = page.locator("#personalMember");
        await picker.locator("option").filter({ hasText: "Moi · Camille" }).waitFor({ state: "attached" });
        assert.equal(await picker.inputValue(), "101");
        await picker.selectOption("102");
        await panel.getByRole("heading", { name: /À traiter par Léa/ }).waitFor();
        await picker.selectOption("101");
        await panel.getByRole("heading", { name: /À traiter par moi/ }).waitFor();
        await picker.selectOption("102");
        await page.reload();
        await page.locator("#list > *").first().waitFor();
        await page.locator("#personalViewButton").click();
        await picker.locator("option").filter({ hasText: "Moi · Camille" }).waitFor({ state: "attached" });
        assert.equal(await picker.inputValue(), "101");
        for (const [account, expected] of [["camille", "101"], ["lea", "102"]]) {
          await page.goto(new URL(`index.html?identity=${account}#view=personal`, origin).href);
          await page.locator(`[data-personal-identity="${expected}"]`).waitFor();
          assert.equal(await page.locator("#personalMember").count(), 0);
          assert.deepEqual(await page.evaluate(() => writes), []);
        }
        for (const account of ["ambiguous", "unknown", "unavailable"]) {
          await page.goto(new URL(`index.html?identity=${account}#view=personal`, origin).href);
          await page.locator("#personalMember").waitFor();
          assert.equal(await page.locator("[data-personal-identity]").count(), 0);
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("PASS personal scope, deadlines, meeting provenance and shared navigation");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
