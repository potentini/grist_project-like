const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./timeline-fixture.cjs");

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const width of [1440, 768, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 1000, isMobile: width === 390 });
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(fixture, { shared: true });
      const base = process.env.TEST_ORIGIN || "http://127.0.0.1:8924/";
      await page.goto(new URL("timeline.html", base).href);
      const projectIds = selector => page.locator(selector).evaluateAll(rows => rows.map(row => row.dataset.nodeId));
      const first = "L1:src:Projets:1", second = "L1:src:Projets:2";
      const table = () => projectIds("#tableView tr.level-1");
      const timeline = () => projectIds("#ganttContainer .grid-row.planning-tier-1");
      const mode = name => page.locator(`button[data-planning-mode="${name}"]`).click();
      const picker = page.locator("#timelineProjectFilter"), summary = picker.getByRole("combobox");
      const filter = label => picker.getByRole("option", { name: new RegExp(label + "$") });
      await page.locator("#tableView tr.level-1").first().waitFor();
      assert.deepEqual(await table(), [second, first]);
      await page.locator(`tr[data-node-id="${first}"] td`).first().click();
      await mode("timeline");
      assert.deepEqual(await timeline(), [second, first]);
      assert.equal(await page.locator("#tableView th").count(), 1);
      const handle = page.locator(".table-title-resize");
      const initialWidth = Number(await handle.getAttribute("aria-valuenow"));
      await handle.press("ArrowLeft");
      assert.equal(Number(await handle.getAttribute("aria-valuenow")), initialWidth - 16);
      await summary.fill("zeta");
      assert.equal(await picker.getByRole("option").count(), 1);
      await filter("Zeta").click();
      assert.deepEqual(await timeline(), [first]);
      await filter("Alpha").click();
      assert.deepEqual(await timeline(), [second, first]);
      await filter("Zeta").click();
      await summary.press("Escape");
      await mode("table");
      assert.deepEqual(await table(), [second]);
      assert.equal(await page.evaluate(() => {
        const toolbar = document.querySelector(".planning-tools");
        const bounds = toolbar.getBoundingClientRect();
        const controls = [...toolbar.querySelectorAll("button, summary")].filter(element => element.getClientRects().length);
        return controls.filter(element => !element.closest(".display-options")).every(element => {
          const box = element.getBoundingClientRect();
          return box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1;
        });
      }), true);
      await mode("split");
      assert.deepEqual(await table(), [second]);
      await page.reload();
      await page.locator("#tableView tr.level-1").first().waitFor();
      assert.deepEqual(await table(), [second]);
      await summary.click();
      await filter("Tous").click();
      assert.deepEqual(await table(), [second, first]);
      await summary.press("Escape");
      await mode("timeline");
      assert.deepEqual(await timeline(), [second, first]);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("PASS single-row toolbar, multi-project filter, shared scope across modes, and saved filter on desktop/tablet/mobile");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
