const assert=require('node:assert/strict');const{chromium}=require('playwright');const{make,setup}=require('./mentions-fixture.cjs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
for(const width of [1440,1024,768,390]){
 const fixture=make(true);for(let i=3;i<55;i++){fixture.data.notes.push({...fixture.data.notes[0],id:i,Titre:'Réunion '+i});fixture.data.projects.push({...fixture.data.projects[0],id:i,Code:'PX'+i,Titre:'Projet '+i});fixture.data.actions.push({...fixture.data.actions[0],id:i+10,Code:'AX'+i,Titre:'Action '+i,Statut:'À faire'});}
 const context=await browser.newContext({viewport:{width,height:900},screen:{width,height:900},hasTouch:width<1100,isMobile:width===390});await context.addInitScript(setup,fixture);await context.route('https://docs.getgrist.com/**',r=>r.fulfill({body:''}));const p=await context.newPage();p.setDefaultTimeout(7500);const errors=[];p.on('pageerror',e=>errors.push(e.stack));
 await p.goto(process.env.TEST_ORIGIN||'http://127.0.0.1:8941/');await p.locator('#list > *').first().waitFor();
 if(width===390){await p.locator('#phoneNav summary').click();await p.locator('#phoneNav [data-view=notes]').click();await p.locator('#phoneFilters').click();}
 else await p.locator('nav [data-view=notes]').click();
 assert.doesNotMatch(await p.locator('#message').innerText(),/lignes chargées|Données actualisées/);
 const bounds=await p.locator('#list').boundingBox();
 if(width>=1100)assert.ok(bounds.y<=110,`Compact header at ${bounds.y}`);
 if(width!==390) {
   const search=await p.locator('#search').boundingBox(), menus=await p.locator('#displaySettings summary').boundingBox();
   await p.screenshot({path:'/tmp/compact-toolbar-'+width+'.png'});
   assert.ok(Math.abs(search.y-menus.y)<3, JSON.stringify({width,search,menus}));assert.ok(menus.x+menus.width<=width);
 }
 const display=p.locator('#displaySettings summary');await display.click();await p.locator('#displaySettings .compact-filter-panel').waitFor({state:'visible'});
 const before=(await p.locator('#list').boundingBox()).y;
 await p.locator('#showArchived').check();await p.locator('#showClosed').check();
 assert.equal((await p.locator('#list').boundingBox()).y,before);
 await p.keyboard.press('Escape');await p.locator('#displaySettings .compact-filter-panel').waitFor({state:'hidden'});
 await p.locator('#advancedFilters summary').click();await p.locator('#advancedFilters .compact-filter-panel').waitFor({state:'visible'});
 const project=p.locator('.compact-quick-filter:has(#projectFilter) .quick-search');
 await project.fill('Auto-évaluation');
 await p.locator('#projectFilter-choices').getByRole('option',{name:/Auto-évaluation/}).click();
 assert.equal(await p.locator('#list [data-kind=notes][data-id="2"]').count(),0);
 await project.press('Escape');

 await p.locator('#hierarchySortSettings summary').click();await p.locator('#hierarchySortSettings .compact-filter-panel').waitFor({state:'visible'});
 assert.equal(await p.locator('#advancedFilters').getAttribute('open'),null);
 await p.keyboard.press('Escape');
 if(width===390)await p.locator('#phoneFilters').click();
 const toolbar=p.locator('#list > .list-toolbar');const original=await toolbar.boundingBox();
 await p.locator('#list').evaluate(e=>e.scrollTop=500);
 const scrolled=await toolbar.boundingBox();assert.ok(Math.abs(scrolled.y-original.y)<=2,`Sticky left toolbar: ${original.y} → ${scrolled.y}`);
 assert.equal(await toolbar.getByRole('button',{name:'Gérer les instances',exact:true}).isVisible(),true);
 assert.deepEqual(errors,[]);
 await p.screenshot({path:'/tmp/compact-toolbar-'+width+'.png'});
 for(const view of ['projects','actions']) {
   if(width===390){await p.locator('#phoneNav summary').click();await p.locator('#phoneNav [data-view='+view+']').click();}
   else await p.locator('nav [data-view='+view+']').click();
   if(!await p.locator('#resetFilters').isDisabled())await p.locator('#resetFilters').click();
   await p.locator('#list').evaluate(e=>e.scrollTop=0);const first=await toolbar.boundingBox();
   await p.locator('#list').evaluate(e=>e.scrollTop=500);const last=await toolbar.boundingBox();
   assert.ok(Math.abs(last.y-first.y)<=2,view+' commands stay visible');
 }
 assert.deepEqual(errors,[]);await context.close();
}console.log('PASS compact single filter row, overlay menus/flags, Escape, one menu at a time and sticky left commands on desktop/tablet/mobile');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
