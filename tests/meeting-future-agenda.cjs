const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { make, setup } = require("./mentions-fixture.cjs");

function localDate(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, "0")).join("-");
}

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const width of [1440, 768, 390]) {
      const fixture = make(true);
      fixture.instanceTable = "Instances";
      fixture.tables.push({ id: 7, tableId: "Instances" });
      fixture.data.instances = [{ id: 10, Nom: "Codir" }, { id: 11, Nom: "Atelier" }];
      fixture.meta.push(
        { id: 2100, parentId: 4, table: "Notes", colId: "PointsReportes", type: "RefList:Points", isFormula: false },
        { id: 2500, parentId: 7, table: "Instances", colId: "Nom", type: "Text", isFormula: false },
      );
      Object.assign(fixture.meta.find(col => col.table === "Notes" && col.colId === "Instance"), {
        type: "Ref:Instances", visibleCol: 2500,
      });
      fixture.data.notes[1].Instance = 10;
      fixture.data.notes[1].Date = "2099-12-01";
      fixture.data.notes[1].Etat = "Prévue";
      fixture.data.notes.push(
        { ...fixture.data.notes[1], id: 3, Code: "N003", Titre: "Séance passée", Date: localDate(-1), Instance: 0 },
        { ...fixture.data.notes[1], id: 4, Code: "N004", Titre: "Séance du jour", Date: localDate(0), Instance: 0 },
        { ...fixture.data.notes[1], id: 5, Code: "N005", Titre: "Séance sans date", Date: null, Instance: 0 },
        { ...fixture.data.notes[1], id: 6, Code: "N006", Titre: "Atelier récente", Date: "2099-12-08", Instance: 11 },
        { ...fixture.data.notes[1], id: 7, Code: "N007", Titre: "Séance intermédiaire", Date: "2099-12-06", Instance: 0 },
        { ...fixture.data.notes[1], id: 8, Code: "N008", Titre: "Atelier suivante", Date: "2099-12-03", Instance: 11 },
        { ...fixture.data.notes[1], id: 9, Code: "N009", Titre: "Codir annulé", Date: "2099-12-07", Etat: "Annulée" },
        { ...fixture.data.notes[1], id: 10, Code: "N010", Titre: "Codir terminé", Date: "2099-12-09", Etat: "Terminée" },
      );
      const newSessionId = fixture.data.notes.length + 1;
      fixture.data.tasks[0].Titre = "Tâche première";
      fixture.data.projects[1].Titre = "Revue thématique";
      fixture.data.streams[1].Titre = "Revue 2027";
      fixture.tables.push({ id: 8, tableId: "Statuts" });
      for (const [index, colId] of ["Code", "Libelle", "Categorie"].entries())
        fixture.meta.push({ id: 2800 + index, parentId: 8, table: "Statuts", colId, type: "Text" });
      fixture.statuses = [
        { id: 20, Code: "TERMINE", Libelle: "Livraison validée", Categorie: "Terminé" },
        { id: 21, Code: "ANNULE", Libelle: "Livraison abandonnée", Categorie: "Annulé" },
      ];
      fixture.meta.find(col => col.parentId === 3 && col.colId === "Statut").type = "Ref:Statuts";
      fixture.data.tasks.push(
        { ...fixture.data.tasks[0], id: 3, Code: "T003", Titre: "Tâche sœur active" },
        { ...fixture.data.tasks[0], id: 4, Code: "T004", Titre: "Tâche close", Statut: 20 },
        { ...fixture.data.tasks[0], id: 5, Code: "T005", Titre: "Tâche abandonnée", Statut: 21 },
        { ...fixture.data.tasks[1], id: 6, Code: "T006", Titre: "Revue thématique Recherche" },
        ...Array.from({ length: 12 }, (_, i) => ({
          ...fixture.data.tasks[1], id: i + 7, Code: "Autre" + i, Titre: "Autre dossier " + i,
        })),
      );
      fixture.data.streams.push(
        { ...fixture.data.streams[0], id: 3, Code: "C003", Titre: "Comité A" },
        { ...fixture.data.streams[1], id: 4, Code: "C004", Titre: "Comité B" },
      );
      const taskParent = fixture.meta.find(col => col.parentId === 3 && col.colId === "Chantier");
      taskParent.type = taskParent.type.replace("Ref:", "RefList:");
      for (const task of fixture.data.tasks) task.Chantier = ["L", task.Chantier];
      fixture.data.tasks.push({
        ...fixture.data.tasks[0], id: 19, Code: "T019", Titre: "Comité commun", Chantier: ["L", 3, 4],
      });
      const ctx = await browser.newContext({
        viewport: { width, height: 900 }, screen: { width, height: 900 },
        hasTouch: width < 1000, isMobile: width === 390,
      });
      await ctx.addInitScript(setup, fixture);
      await ctx.route("https://docs.getgrist.com/**", route => route.fulfill({ body: "" }));
      const page = await ctx.newPage(), errors = [];
      page.setDefaultTimeout(10000);
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:8766/");
      async function edit() {
        await page.locator("#list > *").first().waitFor({ state: "attached" });
        if (await page.locator("#phoneBack").isVisible()) await page.locator("#phoneBack").click();
        if (width === 390) {
          await page.locator("#phoneNav summary").tap();
          await page.locator("#phoneNav [data-view=notes]").tap();
        } else await page.locator("nav [data-view=notes]").click();
        await page.locator('#list [data-kind=notes][data-id="1"]').click();
        await page.locator("#editionButton").click();
        await page.locator("#detail [data-edit]").click();
      }
      await edit();
      const notes = page.locator("#editForm [name=Contenu]");
      await notes.fill("Vérifier @Tâche");
      const attachments = page.getByRole("listbox", { name: "Rattachements proposés" });
      await attachments.getByRole("option", { name: /Tâche première/ }).waitFor();
      const labels = await attachments.getByRole("option").locator("span").allTextContents();
      const siblings = labels.filter(label => /Tâche (première|sœur active)$/.test(label));
      assert.equal(siblings.length, 2);
      assert.equal(labels.indexOf(siblings[1]), labels.indexOf(siblings[0]) + 1);
      assert.ok(labels.some(label => label.endsWith("Tâche externe")));
      assert.ok(!labels.some(label => /Tâche (close|abandonnée)$/.test(label)));
      await notes.fill("Vérifier @Revue");
      await attachments.getByRole("option", { name: /Projets — Revue thématique/ }).waitFor();
      const revue = await attachments.getByRole("option").locator("span").allTextContents();
      assert.deepEqual(revue.slice(0, 3), [
        "Projets — Revue thématique", "Chantiers — Revue 2027", "Tâches — Revue thématique Recherche",
      ]);
      await notes.fill("Vérifier @Comité");
      await attachments.getByRole("option", { name: /Comité commun/ }).waitFor();
      const comite = (await attachments.getByRole("option").locator("span").allTextContents())
        .filter(label => label.includes("Comité"));
      assert.equal(comite.length, 3);
      assert.equal(comite.at(-1), "Tâches — Comité commun");
      const destinations = page.getByRole("listbox", { name: "Réunions destinataires" });
      const chooser = page.getByRole("dialog", { name: "Instance à venir" });
      await notes.fill("Préparer le calendrier #");
      await destinations.getByRole("option", { name: "Instance à venir…", exact: true }).waitFor();
      const options = destinations.getByRole("option");
      assert.deepEqual(await options.locator("span").allTextContents(), [
        "Instance à venir…", "Atelier récente", "Atelier suivante", "Séance intermédiaire", "Autre réunion", "Séance du jour",
      ]);
      const atelier = destinations.getByRole("group", { name: "Atelier", exact: true });
      assert.equal(await atelier.locator(":scope > :first-child").innerText(), "Atelier");
      assert.deepEqual(await atelier.getByRole("option").locator("span").allTextContents(), ["Atelier récente", "Atelier suivante"]);
      assert.equal(await options.first().getAttribute("aria-selected"), "true");
      await notes.fill("Préparer le calendrier #passée");
      await destinations.getByText("Aucune séance trouvée.").waitFor();
      assert.deepEqual(await options.locator("span").allTextContents(), ["Instance à venir…"]);
      await notes.fill("Préparer le calendrier #Codir");
      await options.getByText("Autre réunion", { exact: true }).waitFor();
      await destinations.getByRole("option", { name: "Instance à venir…", exact: true }).click();
      assert.equal(await chooser.getByLabel("Instance", { exact: true }).locator("option:checked").innerText(), "Codir");
      assert.equal(await chooser.getByRole("button", { name: /01\/12\/2099.*Autre réunion/ }).isVisible(), true);
      assert.equal(await chooser.getByRole("button", { name: /Codir (annulé|terminé)/ }).count(), 0);
      if (width === 768) {
        await chooser.getByRole("button", { name: /01\/12\/2099.*Autre réunion/ }).click();
        assert.match(await notes.inputValue(), /#\[Autre réunion\]/);
        await notes.fill("Préparer le calendrier #Codir");
        await destinations.getByRole("option", { name: "Instance à venir…", exact: true }).click();
      }
      const date = width === 768 ? "2099-12-02" : "";
      const pendingLabel = date ? "Codir — 02/12/2099" : "Codir — à planifier";
      await chooser.getByRole("button", { name: "Préparer une nouvelle séance…" }).click();
      if (date) await chooser.locator('input[type=date]').fill(date);
      await chooser.getByRole("button", { name: "Préparer la séance", exact: true }).click();
      assert.ok((await notes.inputValue()).includes("#[" + pendingLabel + "]"));
      assert.equal(await notes.evaluate(el => document.activeElement === el), true);
      const recap = page.locator(".mention-forward-summary");
      assert.ok((await recap.innerText()).includes("Sans rattachement direct · Reporté vers " + pendingLabel));
      assert.match(await recap.innerText(), /participants de la séance destinataire auront accès/);
      await recap.getByRole("button", { name: "Ajouter un rattachement" }).click();
      await page.getByRole("option", { name: /Projets — Auto-évaluation/ }).click();
      assert.doesNotMatch(await recap.innerText(), /Sans rattachement direct/);
      await notes.fill(await notes.inputValue() + "\n\nValider les invitations #Codir");
      if (date) await destinations.getByRole("option", { name: pendingLabel, exact: true }).click();
      else {
        await options.getByText("Autre réunion", { exact: true }).waitFor();
        assert.deepEqual(await options.locator("span").allTextContents(), ["Instance à venir…", "Autre réunion"]);
        await options.first().click();
        await chooser.getByRole("button", { name: pendingLabel, exact: true }).click();
      }
      assert.match(await recap.innerText(), /Valider les invitations · Sans rattachement direct/);
      assert.equal(await page.evaluate(() => writes.length), 0);
      if (width === 1440) {
        await page.reload();
        await edit();
        await page.getByRole("button", { name: "Reprendre le brouillon", exact: true }).click();
        assert.equal((await notes.inputValue()).match(/#\[Codir — à planifier\]/g).length, 2);
        await page.evaluate(() => { window.savedInstances = testDb.data.instances; testDb.data.instances = []; });
        await page.locator("#save").click();
        await page.locator("#editError").getByText(/instance choisie n’est plus disponible/).waitFor();
        assert.equal(await page.evaluate(() => writes.length), 0);
        await page.evaluate(() => { testDb.data.instances = savedInstances; window.loseAck = true; });
      }
      await page.locator("#save").click();
      if (width === 1440) {
        await page.locator("#editError").getByText(/Réponse réseau perdue/).waitFor();
        await page.locator("#save").click();
      }
      await page.locator("#editForm").waitFor({ state: "hidden" });
      const model = await page.evaluate(() => ({ data: testDb.data, batches }));
      assert.equal(model.batches.length, 1);
      assert.equal(model.data.notes.length, newSessionId);
      const session = model.data.notes.find(note => note.id === newSessionId);
      assert.equal(session.Instance, 10);
      assert.equal(session.Etat, date ? "Prévue" : "Brouillon");
      if (date) {
        const dateType = fixture.meta.find(col => col.table === "Notes" && col.colId === "Date").type;
        assert.equal(session.Date, dateType.startsWith("Date") ? Date.parse(date) / 1000 : date);
      }
      assert.deepEqual(session.PointsReportes, ["L", 2, 3]);
      assert.deepEqual(model.data.points[1].Projets, ["L", 1]);
      assert.deepEqual(model.data.points[2].Projets, ["L"]);
      assert.equal(model.data.points[2].NoteOrigine, 1);
      if (width === 390) await page.locator("#phoneBack").click();
      await page.locator(`#list [data-kind=notes][data-id="${newSessionId}"]`).click();
      const agenda = page.locator("#detail [data-meeting-points]");
      await agenda.getByRole("heading", { name: "Points à traiter" }).waitFor();
      assert.equal(await agenda.getByText("Valider les invitations", { exact: true }).first().isVisible(), true);
      assert.deepEqual(errors, []);
      await ctx.close();
    }
    console.log("PASS active suggestions, hierarchy and instance grouping, future agenda, and draft recovery on PC/tablet/mobile");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
