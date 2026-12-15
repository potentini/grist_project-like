const assert=require('node:assert/strict');const{chromium}=require('playwright');const{make,setup}=require('./mentions-fixture.cjs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
 const model=make(true);model.meta.push({id:2900,parentId:4,table:'Notes',colId:'PointsReportes',type:'RefList:Points',isFormula:false});model.data.notes[1].Date='2099-12-01';
 model.teamTable='Collaborateurs';model.tables.push({id:7,tableId:'Collaborateurs'});
 model.meta.push({id:3000,parentId:7,table:'Collaborateurs',colId:'Prenom',type:'Text'},{id:3001,parentId:7,table:'Collaborateurs',colId:'Email',type:'Text'});
 model.data.team=[{id:9,Prenom:'Camille',Email:'camille@example.test'},{id:10,Prenom:'Lou',Email:'lou@example.test'}];
 model.meta.find(c=>c.table==='Actions' && c.colId==='Responsable').type='Ref:Collaborateurs';
 const context=await browser.newContext({viewport:{width:1440,height:950}});await context.addInitScript(setup,model);await context.route('https://docs.getgrist.com/**',r=>r.fulfill({body:''}));
 const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500);
 await p.goto(process.env.TEST_ORIGIN||'http://127.0.0.1:8945/');await p.locator('#list > *').first().waitFor();await p.locator('nav [data-view=notes]').click();await p.locator('#list [data-kind=notes][data-id="1"]').click();await p.locator('#editionButton').click();await p.locator('#detail [data-edit]').click();await p.getByRole('button',{name:'Agrandir la prise de notes'}).click();
 // A late option echo starts another load while the initial one is still fetching tables.
 await p.evaluate(()=>{
  const open=window.open;window.open=(...args)=>(window.notePopup=open(...args));
  const fetch=grist.docApi.fetchTable;let echoed=false;
  grist.docApi.fetchTable=async table=>{
   if(table==='Projets' && window.notePopup){
    if(!echoed){echoed=true;const mapping=structuredClone(await grist.getOption('projectWorkspaceMappingV1'));for(const c of Object.values(mapping))c._mappingRevision=Date.now()+10000;await window.notePopup.grist.setOption('projectWorkspaceMappingV1',mapping);}
    else await new Promise(resolve=>setTimeout(resolve,300));
   }
   return fetch(table);
  };
 });
 const popupPromise=p.waitForEvent('popup');await p.getByRole('button',{name:'Fenêtre autonome',exact:true}).click();const popup=await popupPromise;popup.setDefaultTimeout(7500);popup.on('pageerror',e=>errors.push(e.message));await p.locator('#editForm').waitFor({state:'hidden'});
 const text=popup.locator('#editForm [name=Contenu]');await text.fill('Préparer le dossier @Hceres');
 await popup.getByRole('option',{name:/Projets — Auto-évaluation/}).click();assert.match(await text.inputValue(),/@\[.*Auto-évaluation/);
 await text.fill((await text.inputValue()).trimEnd()+' #Autre');await popup.getByRole('option',{name:/Autre réunion/}).click();assert.match(await text.inputValue(),/#\[.*Autre réunion/);
 await text.fill((await text.inputValue()).trimEnd()+' !todo');await popup.getByRole('option',{name:'Créer une action',exact:true}).click();assert.match(await text.inputValue(),/!\[Action/);
 await text.evaluate(el=>{const at=el.value.lastIndexOf('![')+2;el.setSelectionRange(at,at);el.dispatchEvent(new MouseEvent('click',{bubbles:true}));});
 const settings=popup.getByRole('dialog',{name:'Modifier l’action',exact:true});
 await settings.getByRole('combobox',{name:'Responsable'}).fill('Lou');await settings.getByRole('option',{name:'Lou',exact:true}).click();
 await settings.getByLabel('Date de fin').fill('2099-12-02');await settings.getByRole('button',{name:'Appliquer au brouillon'}).click();
 await popup.locator('#save').click();await popup.locator('#detachedConnection').getByText('Enregistré dans Grist.',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>testDb.data.points.length),2);assert.equal(await p.evaluate(()=>testDb.data.actions.length),4);assert.deepEqual(await p.evaluate(()=>testDb.data.notes[1].PointsReportes),['L',2]);assert.deepEqual(await p.evaluate(()=>testDb.data.points.at(-1).Projets),['L',1]);assert.equal(await p.evaluate(()=>testDb.data.actions.at(-1).Responsable),10);assert.ok(await p.evaluate(()=>!!testDb.data.actions.at(-1).DateFin));assert.deepEqual(errors,[]);
 await context.close();console.log('PASS fresh @, # and !todo in standalone notes after overlapping initial loads and a delayed mapping echo; real links saved');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
