const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {make,setup}=require('./mentions-fixture.cjs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
for(const width of [1440,768,390]){
 const fixture=make(true);fixture.persistOptions=true;fixture.teamTable='Collaborateurs';fixture.instanceTable='Instances';
 fixture.tables.push({id:7,tableId:'Collaborateurs'},{id:8,tableId:'Instances'},{id:9,tableId:'Suivi_Identite'});
 fixture.meta.push({id:2500,parentId:7,table:'Collaborateurs',colId:'Prenom',type:'Text'},
 {id:2501,parentId:7,table:'Collaborateurs',colId:'Email',type:'Text'},
 {id:2502,parentId:9,table:'Suivi_Identite',colId:'Collaborateur',type:'Ref:Collaborateurs'});
 for(const [colId,type] of [['Titre','Text'],['Membres_internes','RefList:Collaborateurs'],['Membres_externes','Text'],['Invites_defaut','Text'],['Responsable','Ref:Collaborateurs'],['Archive','Bool']])fixture.meta.push({id:2600+fixture.meta.length,parentId:8,table:'Instances',colId,type,isFormula:false});
 const title=fixture.meta.find(c=>c.table==='Instances'&&c.colId==='Titre');
 Object.assign(fixture.meta.find(c=>c.table==='Notes'&&c.colId==='Instance'),{type:'Ref:Instances',visibleCol:title.id});
 fixture.meta.push({id:2800,parentId:4,table:'Notes',colId:'ParticipantsInternes',type:'RefList:Collaborateurs'}, {id:2801,parentId:4,table:'Notes',colId:'ParticipantsExternes',type:'Text'});
 fixture.data.team=[{id:9,Prenom:'Camille',Email:'moi@example.test'},{id:10,Prenom:'Lou',Email:'lou@example.test'}];fixture.identity={moi:[{id:2,Collaborateur:9}]};
 fixture.data.instances=[{id:1,Titre:'Comité membre',Membres_internes:['L',9,10],Membres_externes:'Invité externe',Responsable:10,Archive:false},
 {id:2,Titre:'Comité responsable',Membres_internes:['L',10],Membres_externes:'Autre invité',Responsable:9,Archive:false},
 {id:3,Titre:'Autre comité',Membres_internes:['L',10],Responsable:10,Archive:false},
 {id:4,Titre:'Ancien comité',Membres_internes:['L',9],Responsable:9,Archive:true}];
 for(const row of fixture.data.instances) row.Invites_defaut=row.Membres_externes||'';
 const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<1000,isMobile:width===390});await context.addInitScript(setup,fixture);await context.route('https://docs.getgrist.com/**',r=>r.fulfill({body:''}));
 const p=await context.newPage();p.setDefaultTimeout(10000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const manager=p.getByRole('dialog',{name:'Gérer les instances',exact:true});
 const openMapping=async()=>{
   if(width===390){
     if(await p.locator('#phoneBack').isVisible())await p.locator('#phoneBack').click();
     await p.getByRole('button',{name:'Gérer les instances',exact:true}).click();
     await manager.getByRole('button',{name:'Configurer le mapping',exact:true}).click();
   }else await p.locator('#mappingButton').click();
   await p.locator('[data-instance-mapping]').waitFor();
 };

 await p.goto((process.env.TEST_ORIGIN||'http://127.0.0.1:8939/')+'?identity=moi');await p.locator('#list > *').first().waitFor();
 // Simulate settings saved by the former configuration view, including a custom column.
 await p.evaluate(()=>grist.setOption('projectWorkspaceInstancesV1',{table:'Instances',fields:{title:'Titre',internal:'Membres_internes',external:'Invites_defaut',owner:'Responsable',archive:'Archive'}}));
 await p.reload();await p.locator('#list > *').first().waitFor();
 if(width===390){await p.locator('#phoneNav summary').click();await p.locator('#phoneNav [data-view=notes]').click();}else await p.locator('nav [data-view=notes]').click();
 await p.locator('#editionButton').click();await openMapping();
 const section=p.locator('[data-instance-mapping]');
 assert.equal(await section.locator('[data-instance-field=external]').inputValue(),'Invites_defaut');
 await p.locator('#applyMapping').click();await p.locator('#mapping').waitFor({state:'hidden'});
 await p.getByRole('button',{name:'Gérer les instances',exact:true}).click();
 await manager.getByText('Les membres sont copiés', {exact:false}).waitFor();
 assert.equal(await manager.getByText('Configuration des colonnes',{exact:true}).count(),0);
 await manager.getByRole('button',{name:'Fermer',exact:true}).click();
 await p.locator('#list [data-new=notes]').click();await p.locator('#editor [name=Titre]').fill('Séance indépendante');
 const input=p.locator('#editForm [data-search-for=Instance]');
 await p.waitForFunction(()=>document.querySelector('#editForm [name=Instance] option[value="3"]')?.hidden);
 await input.click();const picker=input.locator('..');
 assert.equal(await picker.getByRole('option',{name:'Comité membre',exact:true}).count(),1);
 assert.equal(await picker.getByRole('option',{name:'Comité responsable',exact:true}).count(),1);
 assert.equal(await picker.getByRole('option',{name:'Autre comité',exact:true}).count(),0);
 await picker.getByRole('checkbox',{name:'Tout afficher',exact:true}).check();
 assert.equal(await picker.getByRole('option',{name:'Autre comité',exact:true}).count(),1);
 assert.equal(await picker.getByRole('option',{name:'Ancien comité',exact:true}).count(),0);
 await picker.getByRole('option',{name:'Comité membre',exact:true}).click();
 const internals=p.locator('#editForm [name=ParticipantsInternes]'),externals=p.locator('#editForm [name=ParticipantsExternes]');
 assert.deepEqual(await internals.evaluate(e=>Array.from(e.selectedOptions).map(o=>Number(o.value))),[9,10]);assert.equal(await externals.inputValue(),'Invité externe');
 await internals.selectOption(['10'],{force:true});await externals.fill('Invité de cette séance');
 await input.click();p.once('dialog',d=>d.dismiss());await picker.getByRole('option',{name:'Comité responsable',exact:true}).click();assert.equal(await externals.inputValue(),'Invité de cette séance');
 await p.locator('#save').click();await p.locator('#editor').waitFor({state:'hidden'});
 const saved=await p.evaluate(()=>testDb.data.notes.at(-1));assert.deepEqual(saved.ParticipantsInternes,['L',10]);assert.equal(saved.ParticipantsExternes,'Invité de cette séance');
 assert.equal(await p.evaluate(()=>testDb.data.instances[0].Membres_externes),'Invité externe');
 if(width===390)await p.locator('#phoneBack').click();
 await p.getByRole('button',{name:'Gérer les instances',exact:true}).click();await manager.getByText('Les membres sont copiés',{exact:false}).waitFor();
 await manager.getByLabel('Instance',{exact:true}).selectOption('2');await manager.getByRole('checkbox',{name:'Archive',exact:true}).check();await manager.getByRole('button',{name:'Enregistrer l’instance',exact:true}).click();await manager.getByText('Instance enregistrée.',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>testDb.data.instances[1].Archive),true);assert.equal(await p.evaluate(()=>testDb.data.notes.at(-1).ParticipantsExternes),'Invité de cette séance');
 await manager.getByLabel('Instance',{exact:true}).selectOption('2');await manager.getByRole('checkbox',{name:'Archive',exact:true}).uncheck();await manager.getByRole('button',{name:'Enregistrer l’instance',exact:true}).click();await manager.getByText('Instance enregistrée.',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>testDb.data.instances[1].Archive),false);
 await manager.getByRole('button',{name:'Fermer',exact:true}).click();
 await p.reload();await p.locator('#list > *').first().waitFor();
 const stored=await p.evaluate(()=>grist.getOption('projectWorkspaceInstancesV1'));assert.equal(stored.table,'Instances');assert.equal(stored.fields.internal,'Membres_internes');assert.equal(stored.fields.external,'Invites_defaut');
 await openMapping();assert.equal(await p.locator('[data-instance-field=external]').inputValue(),'Invites_defaut');
 // Explicitly unmapped optional fields must stay unmapped after reload.
 await p.locator('[data-instance-field=external]').selectOption('');
 await p.locator('#applyMapping').click();await p.locator('#mapping').waitFor({state:'hidden'});
 await p.reload();await p.locator('#list > *').first().waitFor();await openMapping();
 assert.equal(await p.locator('[data-instance-field=external]').inputValue(),'');
 assert.deepEqual(errors,[]);await context.close();
}console.log('PASS instance mapping, member/owner filter, show all, archive/restore and independent meeting participants on desktop/tablet/mobile');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
