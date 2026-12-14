const assert=require('node:assert/strict');const{chromium}=require('playwright');const{make,setup}=require('./mentions-fixture.cjs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
 const model=make(true);model.meta.push({id:2900,parentId:4,table:'Notes',colId:'PointsReportes',type:'RefList:Points',isFormula:false});model.data.notes[1].Date='2099-12-01';
 const context=await browser.newContext({viewport:{width:1440,height:950}});await context.addInitScript(setup,model);await context.route('https://docs.getgrist.com/**',r=>r.fulfill({body:''}));
 const p=await context.newPage();p.setDefaultTimeout(10000);const errors=[];p.on('pageerror',e=>errors.push(e.stack));
 await p.goto(process.env.TEST_ORIGIN||'http://127.0.0.1:8944/');await p.locator('#list > *').first().waitFor();await p.locator('nav [data-view=notes]').click();await p.locator('#list [data-kind=notes][data-id="1"]').click();await p.locator('#editionButton').click();await p.locator('#detail [data-edit]').click();
 const source=p.locator('#editForm [name=Contenu]');await source.fill('Préparer le dossier @Hceres');await p.getByRole('option',{name:/Projets — Auto-évaluation/}).click();await source.fill((await source.inputValue()).trimEnd()+' #Autre');await p.getByRole('option',{name:/Autre réunion/}).click();await source.fill((await source.inputValue())+'\nRelancer !todo');await p.getByRole('option',{name:'Créer une action',exact:true}).click();
 const transferred=await source.inputValue();await p.getByRole('button',{name:'Agrandir la prise de notes'}).click();
 const popupPromise=p.waitForEvent('popup');await p.getByRole('button',{name:'Fenêtre autonome',exact:true}).click();const popup=await popupPromise;popup.setDefaultTimeout(15000);popup.on('pageerror',e=>errors.push(e.stack));
 const text=popup.locator('#editForm [name=Contenu]');await text.waitFor();await p.locator('#editForm').waitFor({state:'hidden'});
 assert.equal(await text.inputValue(),transferred);assert.equal(await popup.locator('#save').isVisible(),true);assert.ok((await text.boundingBox()).height>400);
 await p.locator('nav [data-view=projects]').click();await p.locator('#list [data-kind=projects][data-id="1"]').first().click();await p.locator('#detail [data-edit]').click();
 await text.fill((await text.inputValue())+'\nCompléter !todo');await popup.getByRole('option',{name:'Créer une action',exact:true}).click();
 await popup.locator('#save').click();await popup.locator('#detachedConnection').getByText('Enregistré dans Grist.',{exact:true}).waitFor().catch(async e=>{console.error({error:await popup.locator('#editError').innerText(),message:await popup.locator('#message').innerText(),errors});throw e;});
 assert.equal(await p.evaluate(()=>testDb.data.actions.length),5);assert.equal(await p.evaluate(()=>testDb.data.points.length),2);assert.deepEqual(await p.evaluate(()=>testDb.data.notes[1].PointsReportes),['L',2]);
 assert.equal(await p.locator('#editForm [name=Titre]').isVisible(),true); // Parent project remains editable.
 assert.ok(await text.isVisible());assert.match(await p.evaluate(()=>testDb.data.notes[0].Contenu),/\[\[point:/);assert.match(await p.evaluate(()=>testDb.data.notes[0].Contenu),/\[\[action:/);assert.equal(await popup.locator('.mention-block').count(),2);
 await text.fill((await text.inputValue())+'\n\nSuite de la séance');await popup.locator('#save').click();await popup.locator('#detachedConnection').getByText('Enregistré dans Grist.',{exact:true}).waitFor().catch(async e=>{console.error({error:await popup.locator('#editError').innerText(),message:await popup.locator('#message').innerText(),errors});throw e;});
 assert.match(await p.evaluate(()=>testDb.data.notes[0].Contenu),/Suite de la séance/);assert.equal(await p.evaluate(()=>testDb.data.actions.length),5);
 await popup.screenshot({path:'/tmp/note-window.png'});
 await p.locator('#cancel').click();
 await p.evaluate(()=>grist.setOption('directMapping',{levels:Object.fromEntries(['Projets','Chantiers','Taches'].map((tableId,i)=>[i+1,{tableId,nameCol:'Titre',parentCol:i===1?'Projet':i===2?'Chantier':'',startCol:'DateDebut',endCol:'DateFin'}]))}));
 await p.evaluate(()=>{grist.selectedTable.getTableId=async()=> 'Projets';grist.fetchSelectedTable=async()=>[testDb.data.projects[0]];});
 await p.locator('a[href="timeline.html"]').click();
 await p.locator('#embeddedPlanning').waitFor();
 const planning=p.frameLocator('#embeddedPlanning');await planning.locator('[data-planning-projects]').waitFor();await planning.locator('#tableView tr.level-1').first().waitFor();assert.equal(await planning.locator('#tableView tr.level-1').count(),1);
 await text.fill((await text.inputValue())+'\nDepuis la timeline');await popup.locator('#save').click();await popup.locator('#detachedConnection').getByText('Enregistré dans Grist.',{exact:true}).waitFor();
 assert.match(await p.evaluate(()=>testDb.data.notes[0].Contenu),/Depuis la timeline/);
 await planning.locator('a[href="index.html#view=notes"]').click();await p.locator('#embeddedPlanning').waitFor({state:'detached'});

 await popup.reload();await text.waitFor();assert.match(await text.inputValue(),/Suite de la séance/);
 await popup.locator('#detachedConnection').getByText(/Relié au widget/).waitFor();
 // A concurrent edit must not be overwritten; the detached draft remains available.
 await p.evaluate(()=>{testDb.data.notes[0].Contenu+='\nModification concurrente';});await text.fill((await text.inputValue())+'\nMon complément');await popup.locator('#save').click();
 await popup.locator('#editError').getByText(/changé|conflit|modifié/, {exact:false}).waitFor();assert.match(await text.inputValue(),/Mon complément/);assert.match(await p.evaluate(()=>testDb.data.notes[0].Contenu),/Modification concurrente/);
 const savedDb=await p.evaluate(()=>structuredClone(testDb));
 await p.close();await text.fill((await text.inputValue())+'\nSaisie hors connexion');await popup.locator('#save').click();await popup.locator('#editError').getByText(/connexion.*indisponible/i).waitFor();
 const drafts=await popup.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('grist_note_draft_v1:')).map(k=>localStorage.getItem(k)));
 assert.ok(drafts.some(d=>d.includes('Saisie hors connexion')));
 let closePrompt='';popup.once('dialog',async dialog=>{closePrompt=dialog.type();await dialog.dismiss();});await popup.getByRole('button',{name:'Fermer',exact:true}).click();
 assert.equal(closePrompt,'beforeunload');assert.ok(await text.isVisible());assert.deepEqual(errors,[]);
 const restored=await browser.newContext({viewport:{width:1440,height:950},storageState:await context.storageState()});
 await restored.addInitScript(setup,{...model,...savedDb});await restored.route('https://docs.getgrist.com/**',r=>r.fulfill({body:''}));
 const reopen=await restored.newPage();await reopen.goto(process.env.TEST_ORIGIN||'http://127.0.0.1:8944/');await reopen.locator('#list > *').first().waitFor();await reopen.locator('nav [data-view=notes]').click();await reopen.locator('#list [data-kind=notes][data-id="1"]').click();await reopen.locator('#editionButton').click();await reopen.locator('#detail [data-edit]').click();
 await reopen.getByRole('button',{name:'Reprendre le brouillon',exact:true}).click();assert.match(await reopen.locator('#editForm [name=Contenu]').inputValue(),/Saisie hors connexion/);
 await restored.close();
 await context.close();console.log('PASS autonomous notes: transfer, parent navigation/editing, @ and multiple !todo, repeated saves without duplicates, conflicts, disconnected typing and local recovery');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
