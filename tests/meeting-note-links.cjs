const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { make, setup } = require("./mentions-fixture.cjs");
(async () => {
 const browser = await chromium.launch({executablePath:"/usr/bin/chromium", args:["--no-sandbox"]});
 try {
  for (const width of [1440,768,390]) {
   const context = await browser.newContext({viewport:{width,height:900},hasTouch:width<1000,isMobile:width===390});
   await context.addInitScript(setup, make(true));
   await context.route("https://docs.getgrist.com/**",r=>r.fulfill({body:""}));
   const page = await context.newPage(); page.setDefaultTimeout(7500);
   await page.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:8938/");
   await page.locator("#list > *").first().waitFor();
   if(width===390){await page.locator("#phoneNav summary").click();await page.locator("#phoneNav [data-view=notes]").click();}
   else await page.locator("nav [data-view=notes]").click();
   await page.locator('#list [data-kind=notes][data-id="1"]').click();
   await page.locator("#editionButton").click();
   const edit = async()=>page.locator("#detail [data-edit]").click();
   await edit();
   const text=page.locator("#editForm [name=Contenu]");
   const icon = page.getByRole("button",{name:"Agrandir la prise de notes"});
   const [fieldBounds, iconBounds] = await Promise.all([text.boundingBox(), icon.boundingBox()]);
   assert.ok(Math.abs(iconBounds.y - fieldBounds.y) <= 5);
   assert.ok(iconBounds.x + iconBounds.width <= fieldBounds.x + fieldBounds.width);
   await icon.click();
   assert.ok((await text.boundingBox()).height >= 900 * .45);
   await page.locator("dialog.expanded-note-editor").getByRole("button",{name:"Réduire",exact:true}).click();
   await text.fill("Préparer le dossier @Hceres");
   await page.getByRole("option",{name:/Projets — Auto-évaluation/}).click();
   await text.fill((await text.inputValue())+"\nRelancer !todo");
   await page.getByRole("option",{name:"Créer une action",exact:true}).click();
   await text.fill((await text.inputValue())+"\nInformer !todo");
   await page.getByRole("option",{name:"Créer une action",exact:true}).click();
   await page.getByRole("button",{name:"Agrandir la prise de notes"}).click();
   const expanded=page.locator("dialog.expanded-note-editor");
   assert.equal(await expanded.isVisible(),true);
   assert.ok((await expanded.boundingBox()).width > width*.85);
   assert.match(await text.inputValue(),/Informer/);
   await expanded.getByRole("button",{name:"Réduire",exact:true}).click();
   await page.getByRole("button",{name:"Agrandir la prise de notes"}).click();
   await page.locator("dialog.expanded-note-editor").getByRole("button",{name:"Enregistrer",exact:true}).click();
   await page.locator("#editForm").waitFor({state:"hidden"});
   const data=await page.evaluate(()=>structuredClone(testDb.data));
   assert.equal(data.actions.length,5);
   const point=data.points.at(-1), note=data.notes[0];
   assert.ok(note.Contenu.includes("[[point:"+point.id+"]]"));
   assert.ok(note.Contenu.includes("[[action:4]]"));
   assert.ok(note.Contenu.includes("[[action:5]]"));
   await page.locator("#detail [data-slot=Contenu]").getByText("Relancer", {exact:false}).first().waitFor();
   await edit();
   const block=page.locator('[data-block-uid="point:'+point.id+'"]');
   await block.locator('[data-block-field="content"]').fill("Texte du point modifié sans duplication");
   await page.locator("#save").click();
   await page.locator("#editForm").waitFor({state:"hidden"});
   assert.equal(await page.evaluate(()=>testDb.data.actions.length),5);
   assert.equal(await page.evaluate(()=>testDb.data.points.length),2);
   await page.locator("#detail [data-slot=Contenu]").getByText("Texte du point modifié sans duplication",{exact:true}).waitFor();
   await context.close();
  }
  console.log("PASS enlarged editor, multiple todo in one paragraph, durable point/action links and editing existing point without duplicates");
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
