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
Object.assign(model.data.tasks[0], { DateFin: "2026-01-02" });
Object.assign(model.data.tasks[1], { Responsable: 101, DateFin: "2026-12-29" });
Object.assign(model.data.notes[1], { Participants: ["L", 101] });
const participants = model.meta.find(col => col.parentId === 4 && col.colId === "Participants");
participants.type = "RefList:Equipe";
model.data.points.push({ ...model.data.points[0], id: 2, Titre: "Point isolé du Codir", NoteOrigine: 2 });
model.data.actions.push({ ...model.data.actions[0], id: 99, Titre: "Action issue du Codir", Responsable: 101, NoteOrigine: 2, PointOrigine: 0, Projet: 0, Chantier: 0, Tache: 0, DateFin: "2026-12-30" });

model.tables.push({ id: 8, tableId: "Suivi_Identite" });
model.meta.push({ id: 2230, parentId: 8, table: "Suivi_Identite", colId: "Collaborateur", type: "Ref:Equipe" });
model.identity = {
  camille: [{ id: 1, Collaborateur: 101 }],
  lea: [{ id: 2, Collaborateur: 102 }],
  ambiguous: [{ id: 1, Collaborateur: 101 }, { id: 2, Collaborateur: 102 }],
};
(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    const origin = new URL(process.env.TEST_ORIGIN || "http://127.0.0.1:8766/");
    for (const width of [1440, 768, 390]) {
      const touch = width !== 1440;
      const page = await browser.newPage({ viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: touch, isMobile: width === 390 });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(fixture.setup, model);
      await page.goto(origin.href);
      await page.locator("#list > *").first().waitFor();
      const navigation = page.locator(".workspace-header > nav > *");
      assert.deepEqual((await navigation.allTextContents()).slice(-3), ["À faire", "Me concernant", "Table / Timeline"]);
      await page.locator("#personalViewButton").click();
      await page.locator("#personalMember").selectOption("101");
      const panel = page.locator("#personalView");
      assert.match(await panel.locator(".personal-group").first().innerText(), /Tâche externe/);
      assert.match(await panel.locator(".personal-group").last().innerText(), /Léa/);
      await panel.getByRole("button", { name: "Projets", exact: true }).click();
      assert.equal(await panel.locator('[data-personal-kind="tasks"]').count(), 2);
      assert.match(await panel.locator('[data-personal-kind="projects"][data-personal-id="2"] > summary').innerText(), /Chemin de rattachement/);
      await panel.getByRole("button", { name: "Réunions et points" }).click();
      assert.equal(await panel.locator('[data-personal-kind="notes"]').count(), 1);
      assert.match(await panel.locator('[data-personal-kind="points"][data-personal-id="2"] > summary').innerText(), /Point isolé.*Issu de Autre réunion/s);
      assert.equal(await panel.locator('[data-personal-kind="notes"][data-personal-id="2"]').count(), 0);
      await panel.getByRole("button", { name: "Actions", exact: true }).click();
      assert.match(await panel.locator('[data-personal-id="99"] > summary').innerText(), /Action issue du Codir.*Issu de Autre réunion/s);
      const classicLabels = await navigation.allTextContents();
      await navigation.getByText("Table / Timeline", { exact: true }).click();
      await navigation.getByText("Me concernant", { exact: true }).waitFor();
      assert.deepEqual(await navigation.allTextContents(), classicLabels);
      await navigation.getByText("Me concernant", { exact: true }).click();
      await page.locator("#personalMember").waitFor();
      assert.equal(await page.locator("#personalMember").inputValue(), "101");
      if (width === 1440) {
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
