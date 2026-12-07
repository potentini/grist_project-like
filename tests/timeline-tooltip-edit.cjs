const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./timeline-fixture.cjs");

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const width of [1440, 768, 390]) {
      const touch = width === 390;
      const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: touch, isMobile: touch });
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(fixture);
      await page.addInitScript(() => {
        const apply = grist.docApi.applyUserActions;
        grist.docApi.applyUserActions = (...args) => {
          if (window.rejectEdit) {
            window.rejectEdit = false;
            return Promise.reject(new Error("Échec Grist simulé"));
          }
          return apply(...args);
        };
        db.Taches[0].DateDebut = "2026-12-10";
      });
      const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:8922/";
      await page.goto(new URL("timeline.html", origin).href);
      await page.locator('tr[data-node-id="L1:src:Projets:1"] td').first().click();
      await page.locator('button[data-planning-mode="timeline"]').click();
      await page.locator("#toggleDateEditBtn").click();
      const bar = page.locator('.gantt-bar[data-node-id="L3:src:Taches:1"]');
      const other = page.locator('.gantt-milestone[data-node-id="L3:src:Taches:2"]');
      const tooltip = page.locator("#tooltip");
      const editor = tooltip.locator("[data-edit-input]");
      const save = tooltip.getByRole("button", { name: "Enregistrer" });
      const cancel = tooltip.getByRole("button", { name: "Annuler" });
      const open = async () => {
        if (touch) await bar.tap();
        else await bar.hover();
        await tooltip.locator('button[data-field="name"]').click();
        await editor.waitFor();
      };
      await open();
      assert.equal(await tooltip.getAttribute("role"), "dialog");
      const [saveBox, cancelBox, editBox] = await Promise.all([save.boundingBox(), cancel.boundingBox(), editor.boundingBox()]);
      assert.equal(saveBox.width, cancelBox.width);
      assert.equal(saveBox.height, cancelBox.height);
      assert.equal(saveBox.y, cancelBox.y);
      assert.ok(cancelBox.y + cancelBox.height <= editBox.y);
      await editor.fill("Brouillon à annuler");
      await other.dispatchEvent("mouseenter", { clientX: 150, clientY: 260 });
      await page.locator(".task-list-header").click();
      assert.equal(await editor.inputValue(), "Brouillon à annuler");
      assert.equal(await tooltip.locator(".tooltip-title").innerText(), "Tard");
      await tooltip.locator('button[data-field="end"]').click();
      assert.equal(await editor.inputValue(), "Brouillon à annuler");
      await cancel.click();
      await tooltip.locator("[data-edit-input]").waitFor({ state: "hidden" });
      assert.equal(await page.evaluate(() => writes.length), 0);
      await open();
      await editor.fill("Brouillon au clavier");
      await editor.press("Escape");
      await editor.waitFor({ state: "hidden" });
      await open();
      await editor.fill("Nouveau titre");
      await page.evaluate(() => { window.rejectEdit = true; });
      await save.click();
      await page.getByText("Échec Grist simulé", { exact: true }).waitFor();
      assert.equal(await editor.inputValue(), "Nouveau titre");
      assert.equal(await page.evaluate(() => writes.length), 0);
      await editor.press("Enter");
      await page.waitForFunction(() => db.Taches[0].Titre === "Nouveau titre");
      await editor.waitFor({ state: "hidden" });
      assert.equal(await page.evaluate(() => writes.length), 1);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("PASS hover editor: pinned item and draft, compact controls, cancel, keyboard save and retry");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
