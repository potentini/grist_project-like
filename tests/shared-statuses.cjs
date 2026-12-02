const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./mentions-fixture.cjs");
const timelineFixture = require("./timeline-fixture.cjs");
const origin = new URL(process.env.TEST_ORIGIN || "http://127.0.0.1:8766/");

const model = fixture.make(true);
model.tables.push({ id: 8, tableId: "Statuts" });
for (const [i, [colId, label]] of [["Libell_", "Libellé"], ["Cat_gorie", "Catégorie"], ["Code", "Code"],
  ["Couleur", "Couleur"], ["Ordre", "Ordre"], ["Symbole", "Symbole"]].entries()) {
  model.meta.push({ id: 2800 + i, parentId: 8, table: "Statuts", colId, label, type: "Text" });
}
model.statuses = [
  { id: 5, Code: "TERMINE", Libell_: "Livré", Cat_gorie: "Terminé", Couleur: "#7FC7E8", Ordre: 50, Symbole: "✓" },
  { id: 9, Code: "EN_ATTENTE", Libell_: "En attente", Cat_gorie: "Ouvert", Couleur: "#F3D44F", Ordre: 30, Symbole: "‖" },
  { id: 12, Code: "ANNULE", Libell_: "Annulé", Cat_gorie: "Annulé", Couleur: "#818387", Ordre: 60, Symbole: "×" },
];
model.meta.find(col => col.table === "Actions" && col.colId === "Statut").type = "Ref:Statuts";
for (const [index, row] of model.data.actions.entries()) {
  row.Statut = [9, 5, 12][index];
  row.DateFin = "2024-01-03";
}

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
    await page.addInitScript(fixture.setup, model);
    await page.goto(origin.href);
    await page.locator("nav [data-view=actions]").click();
    const actions = page.locator("#list [data-kind=actions]");
    await actions.first().waitFor();
    assert.equal(await actions.count(), 1);
    assert.match(await actions.first().innerText(), /Statut : En attente/);
    assert.doesNotMatch(await actions.first().innerText(), /‖|✓|×/);
    assert.equal(await actions.first().locator(".card-facts [style*=background]").count(), 0);
    await page.locator("#showClosed").check();
    assert.equal(await actions.count(), 3);
    await page.locator("#overdue").check();
    assert.equal(await actions.count(), 1);
    await page.locator("#overdue").uncheck();
    await page.locator("#showClosed").uncheck();
    await page.locator("#editionButton").click();
    await page.locator('#list [data-quick-kind="actions"][data-quick-id="1"][data-quick-field="Statut"]').click();
    const choices = page.locator("#quickUpdateChoices");
    assert.deepEqual(await choices.locator("button").allTextContents(), ["Non renseigné", "En attente", "Livré", "Annulé"]);
    await choices.getByRole("button", { name: "Livré", exact: true }).click();
    await actions.first().waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => writes.at(-1)[3].Statut), 5);
    await page.locator("#showClosed").check();
    assert.equal(await actions.count(), 3);
    await page.close();

    const timeline = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await timeline.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
    await timeline.addInitScript(timelineFixture, { shared: true, statuses: true });
    await timeline.goto(new URL("timeline.html", origin).href);
    const table = timeline.locator("#hierarchyTableWrap");
    await table.getByText("En attente", { exact: true }).first().waitFor();
    assert.equal(await table.getByText("Tôt", { exact: true }).count(), 0);
    assert.equal(await table.getByText("Sans date", { exact: true }).count(), 0);
    await timeline.getByRole("button", { name: "Masquer les libellés" }).click();
    assert.equal(await timeline.locator(".timeline-status-symbol").count(), 0);
    assert.doesNotMatch(await timeline.locator("#ganttContainer").innerText(), /‖|✓|×/);
    const statusTrack = timeline.locator(".gantt-milestone[data-node-id^='L3:src:Taches:1']").first();
    assert.equal(await statusTrack.evaluate(node => getComputedStyle(node).backgroundColor), "rgb(243, 212, 79)");
    await timeline.locator(".planning-display summary").click();
    await timeline.locator("#timelineShowClosed").check();
    await table.getByText("Livré", { exact: true }).first().waitFor();
    assert.equal(await table.locator('tr[data-node-id^="L3:src:Taches:3"]').first().getByText("Annulé", { exact: true }).count(), 1);
    await timeline.reload();
    await table.getByText("Livré", { exact: true }).first().waitFor();
    await timeline.close();
    console.log("PASS shared status categories, plain labels and optional timeline colors, show/hide, overdue, quick reference write and timeline reload");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
