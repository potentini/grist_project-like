const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { chromium } = require("playwright");
const fixture = require("./mentions-fixture.cjs");

const runtime = { window: {} };
vm.runInNewContext(fs.readFileSync(require.resolve("../meeting-metadata.js"), "utf8"), runtime);
const { plan, read } = runtime.window.workspaceMeetingMetadata;
const configs = { notes: { table: "Sujets" }, points: { table: "Points" }, actions: { table: "Actions" } };
const mapped = {
  notes: { Titre: { colId: "Titre" }, Date: { colId: "Date" }, Code: { colId: "Code" } },
  points: { NoteOrigine: { colId: "NoteOrigine", type: "Ref:Sujets" } },
  actions: { NoteOrigine: { colId: "NoteOrigine", type: "Text" }, PointOrigine: { colId: "PointOrigine", type: "Ref:Points" } },
};
const makePlan = columns => plan(kind => configs[kind], (kind, column) => mapped[kind][column], columns);
const actions = makePlan([]);
assert.deepEqual([...actions.map(row => row[1])], ["Points", "Actions"]);
assert.match(actions[0][3].formula, /json.dumps\(\[reunion.id, str\(reunion.Titre or ""\), jour\]\)/);
assert.match(actions[1][3].formula, /Sujets.lookupRecords\(Code=\$NoteOrigine\)/);
assert.match(actions[1][3].formula, /return point.Suivi_ReunionRepere if point/);
assert.equal(makePlan(actions.map(([, table, colId, details]) => ({ table, colId, ...details }))).length, 0);
assert.throws(() => makePlan([{ table: "Points", colId: "Suivi_ReunionRepere", type: "Text" }]), /autre formule/);
assert.equal(read({ Suivi_ReunionRepere: "invalid" }), null);

(async () => {
  const model = fixture.make(true);
  model.data.notes = [];
  const copy = model.data.points[0];
  const entry = (id, meeting, title, day) => ({ ...copy, id, NoteOrigine: meeting, Titre: "Point " + id,
    Suivi_ReunionRepere: JSON.stringify([meeting, title, day]) });
  model.data.points = [
    entry(1, 21, "Comité du 21", "2026-11-21"),
    entry(2, 26, "Comité du 26", "2026-11-26"),
    { ...entry(3, 26, "Comité du 26", "2026-11-26"), Projets: ["L"], Chantiers: ["L"], Taches: ["L"] },
  ];
  model.data.actions[0].Suivi_ReunionRepere = JSON.stringify([26, "Comité du 26", "2026-11-26"]);
  const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:8766/";
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
    await page.addInitScript(fixture.setup, model);
    await page.goto(origin);
    await page.locator('.workspace-header [data-view="notes"]').click();
    await page.locator("[data-meeting-followup]").click();
    const modal = page.locator("#meetingFollowup");
    const headings = () => modal.locator(".followup-meeting h4").allTextContents();
    const mode = page.locator("#meetingFollowupMode");
    const project = page.locator("#meetingFollowupTarget");
    assert.equal(await mode.inputValue(), "project");
    assert.deepEqual(await mode.locator("option").allTextContents(), ["Projet", "Instance"]);
    assert.equal(await project.inputValue(), "all");
    assert.deepEqual(await headings(), ["26/11/2026 — Comité du 26", "21/11/2026 — Comité du 21"]);
    assert.equal(await modal.getByRole("button", { name: "Ouvrir la réunion" }).count(), 0);
    assert.equal(await modal.locator(".followup-entry").count(), 3);
    await page.locator("#meetingFollowupOrder").selectOption("asc");
    assert.deepEqual(await headings(), ["21/11/2026 — Comité du 21", "26/11/2026 — Comité du 26"]);
    await project.selectOption("none");
    assert.deepEqual(await headings(), ["26/11/2026 — Comité du 26"]);
    assert.equal(await modal.locator(".followup-entry").count(), 1);
    await project.selectOption("1");
    assert.equal((await headings()).length, 2);
    assert.equal(await modal.locator(".followup-entry").count(), 2);
    await page.locator("#meetingFollowupSearch").fill("Comité du 26");
    assert.deepEqual(await headings(), ["26/11/2026 — Comité du 26"]);
    await modal.getByRole("button", { name: "Ouvrir le point" }).first().click();
    assert.match(await page.locator("#detail .point-origin").first().innerText(), /Comité du 26 · 26\/11\/2026/);
    await page.locator('.workspace-header [data-view="actions"]').click();
    await page.locator("[data-action-followup]").click();
    await page.locator("#actionFollowup").getByText(/Réunion Comité du 26 · 26\/11\/2026/).first().waitFor();
    assert.deepEqual(await page.evaluate(() => writes), []);
    console.log("PASS formula planning and private meeting title/date in point and action follow-up");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
