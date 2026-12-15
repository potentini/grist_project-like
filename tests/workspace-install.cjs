const assert = require("node:assert/strict");
const { chromium } = require("playwright");

function gristFixture({ existing, failure }) {
  const stateKey = "installation-fixture";
  const db = JSON.parse(sessionStorage.getItem(stateKey) || "null") || {
    tables: [{ id: 1, tableId: existing ? "Projets" : "Table1" }],
    columns: [{ id: 1, parentId: 1, colId: "Titre", type: "Text", isFormula: false }],
    records: existing ? [{ id: 1, Titre: "Projet à préserver" }] : [],
    opts: {}, calls: [], failure, directory: [],
    resources: [{ id: 1, tableId: "", colIds: "" }], rules: [],
  };
  const save = () => sessionStorage.setItem(stateKey, JSON.stringify(db));
  window.installDb = db;
  let callback;
  window.grist = {
    ready() {}, onRecords() {},
    onOptions(listener) { callback = listener; listener(db.opts); },
    selectedTable: { getTableId: async () => null },
    getOption: async key => db.opts[key],
    setOption: async (key, value) => {
      db.opts[key] = structuredClone(value); save(); callback(db.opts);
    },
    docApi: {
      getDocName: async () => "install-test",
      fetchTable: async table => structuredClone(table === "_grist_Tables" ? db.tables :
        table === "_grist_Tables_column" ? db.columns :
        table === "_grist_ACLResources" ? db.resources :
        table === "_grist_ACLRules" ? db.rules :
        table === "Collaborateurs" ? db.directory : existing && table === "Projets" ? db.records : []),
      applyUserActions: async actions => {
        if (db.failure === "denied") {
          db.failure = ""; save(); throw Error("Accès refusé");
        }
        db.calls.push(actions);
        const resourceIds = new Map();
        const retValues = actions.map(([op, table, col, options]) => {
          const parent = db.tables.find(t => t.tableId === table);
          const index = db.columns.findIndex(c => c.parentId === parent?.id && c.colId === col);
          switch (op) {
            case "AddTable": {
              if (parent) throw Error("Table déjà présente");
              const id = db.tables.length + 1;
              db.tables.push({ id, tableId: table });
              for (const field of col) {
                const { id: colId, ...info } = field;
                db.columns.push({ ...info, id: db.columns.length + 1, parentId: id, colId });
              }
              return { id, table_id: table };
            }
            case "AddColumn":
            case "AddVisibleColumn":
              db.columns.push({ ...options, id: Math.max(...db.columns.map(c => c.id)) + 1, parentId: parent.id, colId: col });
              break;
            case "AddRecord":
              if (table === "_grist_ACLResources") {
                const id = db.resources.length + 1;
                resourceIds.set(col, id);
                db.resources.push({ id, ...options });
              } else if (table === "_grist_ACLRules") {
                db.rules.push({ id: db.rules.length + 1, ...options, resource: resourceIds.get(options.resource) ?? options.resource });
              } else throw Error("Table inattendue : " + table);
              break;
            case "ModifyColumn": {
              assertColumn(index);
              if (options.type?.includes(":") && !db.tables.some(t => t.tableId === options.type.split(":")[1]))
                throw Error("Cible de référence manquante");
              Object.assign(db.columns[index], options);
              break;
            }
            case "UpdateRecord":
              Object.assign(db.columns.find(c => c.id === col), options);
              break;
            case "SetDisplayFormula":
              db.columns.find(c => c.parentId === parent.id && c.colId === options).displayCol = 99;
              break;
            case "RemoveColumn":
              assertColumn(index);
              db.columns.splice(index, 1);
              break;
            default: throw Error("Action inattendue : " + op);
          }
        });
        const lost = (db.failure === "lost" && actions[0][0] === "AddTable") ||
          (db.failure === "lost-formulas" && actions.some(([op, , name]) => op === "AddVisibleColumn" && name === "ACL_Lecteurs"));
        if (lost) db.failure = "";
        save();
        if (lost) throw Error("Réponse perdue");
        return { retValues };
      },
    },
  };
  function assertColumn(index) {
    if (index < 0) throw Error("Colonne manquante");
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const scenario of ["skip", "existing", "fresh", "denied", "lost", "lost-formulas"]) {
      const width = scenario === "fresh" ? 768 : 1440;
      const page = await browser.newPage({ viewport: { width, height: 1000 }, hasTouch: width === 768 });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      await page.addInitScript(gristFixture, { existing: scenario === "existing", failure: scenario });
      await page.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:8766/");
      const trigger = page.getByRole("button", { name: "Installer les tables du suivi…" });
      const dialog = page.getByRole("dialog", { name: "Installer les tables du suivi" });
      const create = dialog.getByRole("button", { name: /Créer les tables|Reprendre l’installation/ });
      await trigger.click();
      if (scenario === "skip" || scenario === "existing") {
        assert.equal(await create.isDisabled(), scenario === "existing");
        await dialog.getByRole("button", { name: "Utiliser mes tables" }).click();
        assert.equal(await page.locator("#mapping").isVisible(), true);
        assert.deepEqual(await page.evaluate(() => installDb.calls), []);
        assert.deepEqual(await page.evaluate(() => installDb.opts), {});
        if (scenario === "existing")
          assert.equal(await page.locator('[data-map=projects][data-field=table]').inputValue(), "Projets");
      } else {
        await create.click();
        if (scenario === "lost" || scenario === "lost-formulas" || scenario === "denied") {
          await dialog.getByRole("status").getByText(/Installation interrompue/).waitFor();
          if (scenario === "lost" || scenario === "lost-formulas") {
            assert.equal(await page.evaluate(() => installDb.tables.length), 9);
            await page.reload();
            await page.locator("#list > *").first().waitFor({ state: "attached" });
            if (!(await page.locator("#mapping").isVisible())) await page.locator("#mappingButton").click();
            await trigger.click();
          } else assert.equal(await page.evaluate(() => installDb.tables.length), 1);
          await create.click();
        }
        await dialog.waitFor({ state: "hidden" });
        await page.locator("#message").getByText(/mapping est enregistré/).waitFor();
        const { calls, tables, columns, opts } = await page.evaluate(() => installDb);
        assert.equal(tables.length, 9);
        assert.equal(calls.filter(batch => batch[0][0] === "AddTable").length, 1);
        const mapping = opts.projectWorkspaceMappingV1;
        assert.deepEqual(Object.keys(mapping).sort(), ["actions", "notes", "points", "projects", "streams", "tasks", "team"]);
        const column = (kind, field) => columns.find(c => c.id === mapping[kind].columnRefs[field]);
        assert.equal(column("streams", "Projet").type, "RefList:Projets");
        assert.equal(column("tasks", "Chantier").type, "RefList:Chantiers");
        assert.equal(column("notes", "ParticipantsInternes").type, "RefList:Collaborateurs");
        assert.equal(column("notes", "PointsReportes").type, "RefList:Points");
        assert.equal(column("actions", "Projet").type, "RefList:Projets");
        assert.equal(column("notes", "Instance").type, "Ref:Instances");
        assert.equal(column("notes", "Titre").isFormula, true);
        assert.equal(column("actions", "Responsable").visibleCol, column("team", "Prenom").id);
        assert.match(column("actions", "Responsable").formula, /user\.Email/);
        assert.match(column("notes", "ParticipantsInternes").formula, /\$gristHelper_SuiviParticipants/);
        assert.equal(columns.find(c => c.colId === "gristHelper_SuiviParticipants").type, "RefList:Collaborateurs");
        assert.equal(opts.directMapping.levels[2].parentCol, "Projet");
        for (const kind of ["points", "actions"]) {
          const marker = columns.find(c => c.parentId === mapping[kind].tableRef && c.colId === "Suivi_ReunionRepere");
          assert.equal(marker?.isFormula, true);
          assert.match(marker.formula, /reunion\.Titre/);
          assert.match(marker.formula, /reunion\.Date/);
        }
        for (const [kind, field, type] of [
          ["notes", "ACL_Lecteurs", "RefList:Collaborateurs"],
          ["points", "ACL_Reunions", "RefList:Notes"],
          ["points", "ACL_Lecteurs", "RefList:Collaborateurs"],
          ["actions", "ACL_Lecteurs", "RefList:Collaborateurs"],
        ]) {
          const acl = columns.find(c => c.parentId === mapping[kind].tableRef && c.colId === field);
          assert.equal(acl?.type, type);
          assert.equal(acl.isFormula, true);
          assert.ok(acl.formula);
        }
        assert.deepEqual(await page.evaluate(() => installDb.rules), []);
        assert.equal(columns.some(c => c.colId.startsWith("gristHelper_WorkspaceSetup")), false);
        await page.reload();
        await page.locator("#list > *").first().waitFor({ state: "attached" });
        await page.locator("#mappingButton").click();
        assert.equal(await page.locator('[data-map=notes][data-field=Instance]').inputValue(), "Instance");
        assert.equal(await trigger.count(), 0);
        assert.equal(await page.locator('#configureMeetingMetadata').count(), 0);
        assert.equal(await page.locator('#configureDefaults').count(), 0);
        assert.equal(await page.locator('#configureIdentity').count(), 1);
        assert.equal(await page.locator('#configureAccess').count(), 1);
        if (scenario === "fresh") {
          const accessTrigger = page.getByRole("button", { name: "Préparer ou activer les droits…" });
          const access = page.getByRole("dialog", { name: "Droits d’accès au suivi" });
          const prepare = access.getByRole("button", { name: "Préparer les formules" });
          const activate = access.getByRole("button", { name: "Activer les restrictions" });
          const close = access.getByRole("button", { name: "Fermer" });
          await accessTrigger.click();
          await access.getByRole("status").getByText(/Renseignez d’abord/).waitFor();
          assert.equal(await activate.isDisabled(), true);
          assert.equal(await prepare.isDisabled(), true);
          await access.getByRole("status").getByText(/formules sont installées/).waitFor();
          assert.deepEqual(await page.evaluate(() => installDb.rules), []);
          await close.click();
          await page.evaluate(() => installDb.directory.push(
            { id: 1, Email: "alex@example.org" },
            { id: 2, Email: "Alex@example.org" },
          ));
          await accessTrigger.click();
          await access.getByRole("status").getByText(/adresses.*uniques/).waitFor();
          assert.equal(await activate.isDisabled(), true);
          await close.click();
          await page.evaluate(() => {
            installDb.directory[1].Email = "sam@example.org";
            installDb.resources.push({ id: 2, tableId: "Notes", colIds: "*" });
            installDb.rules.push({ id: 1, resource: 2, permissionsText: "-R" });
          });
          await accessTrigger.click();
          await access.getByRole("status").getByText(/Des règles d’accès existent déjà/).waitFor();
          assert.equal(await activate.isDisabled(), true);
          assert.equal(await page.evaluate(() => installDb.rules.length), 1);
          await close.click();
          await page.evaluate(() => {
            installDb.rules = [];
            installDb.resources.pop();
          });
          await accessTrigger.click();
          await access.getByRole("status").getByText(/2 adresse\(s\) vérifiée\(s\)/).waitFor();
          await activate.click();
          await access.getByRole("status").getByText(/Restrictions actives/).waitFor();
          const { rules: policy, resources } = await page.evaluate(() => installDb);
          const rulesFor = (table, columns) => policy
            .filter(rule => resources.some(row => row.id === rule.resource && row.tableId === table && row.colIds === columns))
            .sort((a, b) => a.rulePos - b.rulePos);
          const noteRules = rulesFor("Notes", "*");
          assert.deepEqual(noteRules.map(rule => rule.permissionsText), ["+CRUD", "+RU", "+R", "+C", "-CRUD"]);
          assert.match(noteRules[1].aclFormula, /rec\.ACL_Lecteurs/);
          assert.match(noteRules[3].aclFormula, /not newRec\.PointsReportes/);
          assert.ok(rulesFor("Notes", "PointsReportes").some(rule => rule.permissionsText === "-U"));
          assert.ok(rulesFor("Collaborateurs", "Email").some(rule => rule.permissionsText === "-U"));
          assert.ok(rulesFor("Projets", "Responsable").some(rule => rule.permissionsText === "-U"));
          assert.ok(rulesFor("*", "*").some(rule => rule.permissionsText === "-S"));
          await close.click();
          await accessTrigger.click();
          await access.getByRole("status").getByText(/Restrictions actives/).waitFor();
          assert.equal(await activate.isDisabled(), true);
          assert.deepEqual(await page.evaluate(() => installDb.rules), policy);
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("PASS optional Grist schema install, existing mapping, types and references, restart recovery, automatic ACL formulas, conflict checks and explicit activation");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
