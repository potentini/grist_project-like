const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { make, setup } = require("./mentions-fixture.cjs");

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    const model = make(true);
    for (const [table, parentId] of [["Notes", 4], ["Actions", 5]]) {
      model.meta.push(
        { id: 3000 + parentId, parentId, table, colId: "Created_at", type: "DateTime:UTC" },
        { id: 3100 + parentId, parentId, table, colId: "Maj", label: "Date de modification", type: "DateTime:UTC" },
      );
    }
    model.meta.push({ id: 3200, parentId: 5, table: "Actions", colId: "DateDebut", type: "Date" });
    const june5 = Date.parse("2026-06-05T00:00:00Z") / 1000;
    const at = hour => june5 + hour * 3600;
    const records = [
      { id: 1, Titre: "Modifiée après les autres", Date: june5, Maj: at(17), Created_at: at(8), Projet: 1 },
      { id: 2, Titre: "Créée en milieu de journée", Date: "2026-06-05", Created_at: at(12), Projet: 2 },
      { id: 3, Titre: "Créée le matin", Date: "2026-06-05T00:00:00Z", Created_at: at(10) },
      { id: 4, Titre: "Sans horodatage", Date: "2026-06-05", Projet: 1 },
      { id: 5, Titre: "Date la plus récente", Date: "2026-06-06", Created_at: at(7) },
      { id: 6, Titre: "Date ancienne", Date: "2026-06-04", Maj: at(19), Projet: 2 },
      { id: 7, Titre: "Sans date", Maj: at(20) },
      { id: 8, Titre: "Même date sans horodatage", Date: "2026-06-05" },
    ];
    model.data.notes = records;
    model.data.points = [];
    model.data.actions = records.map(({ Date, ...row }) => row.id === 5
      ? { ...row, DateDebut: Date }
      : { ...row, DateFin: Date });
    const expected = [5, 1, 2, 3, 8, 4, 6, 7];
    for (const width of [1440, 768, 390]) {
      const phone = width === 390;
      const page = await browser.newPage({ viewport: { width, height: 900 }, screen: { width, height: 900 }, hasTouch: width < 1000, isMobile: phone });
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(setup, model);
      await page.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:8766/");
      await page.locator("#list [data-kind]").first().waitFor();
      for (const kind of ["notes", "actions"]) {
        if (phone) {
          await page.locator("#phoneNav summary").tap();
          await page.locator(`#phoneNav [data-view=${kind}]`).tap();
        } else await page.locator(`header > nav [data-view=${kind}]`).click();
        const cards = page.locator(`#list [data-kind=${kind}]`);
        assert.deepEqual(await cards.evaluateAll(elements => elements.map(card => Number(card.dataset.id))), expected);
      }
      assert.match(await page.locator('#list [data-kind=actions][data-id="1"]').innerText(), /Auto-évaluation Hcéres/);
      assert.equal(await page.evaluate(() => writes.length), 0);
      await page.close();
    }
    console.log("PASS chronological meeting and action cards on PC, tablet and phone");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
