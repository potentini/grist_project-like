const assert=require('node:assert/strict');const{chromium}=require('playwright');const{make,setup}=require('./mentions-fixture.cjs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
 for(const delayed of [false,true])for(const touch of [false,true]) {
  const context=await browser.newContext({viewport:{width:1440,height:900},screen:{width:touch?390:1440,height:900},hasTouch:touch,isMobile:touch});
  await context.addInitScript(setup,make(true));
  if(delayed)await context.addInitScript(()=>{const read=grist.getOption;grist.getOption=async k=>{await new Promise(r=>setTimeout(r,200));return read(k);};});
  await context.route('https://docs.getgrist.com/**',r=>r.fulfill({body:''}));const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.TEST_ORIGIN||'http://127.0.0.1:8943/');await p.locator('#list > *').first().waitFor();
  await p.locator('#search').fill('dossier');
  for(const width of [1000,740,390,1200,820,1440,390,1440]) {
   await p.setViewportSize({width,height:900});await p.waitForTimeout(70);
   const state=await p.evaluate(()=>({wrappers:document.querySelectorAll('.compact-quick-filter').length,quick:document.querySelectorAll('.compact-quick-filter .quick-search').length,
    picks:document.querySelectorAll('.quick-picker').length,searches:document.querySelectorAll('#search').length,
    source:['projectFilter','ownerFilter','statusFilter'].map(id=>document.getElementById(id).parentElement.className)}));
   assert.equal(state.wrappers,3,JSON.stringify({delayed,touch,width,state}));assert.equal(state.quick,3,JSON.stringify({delayed,touch,width,state}));assert.equal(state.picks,3);assert.equal(state.searches,1);
   assert.equal(await p.locator('#search').inputValue(),'dossier');
  }
  await p.locator('#search').fill('');
  const project=p.locator('.compact-quick-filter:has(#projectFilter) .quick-search');await project.fill('Auto-évaluation');
  await p.locator('#projectFilter-choices').getByRole('option',{name:/Auto-évaluation/}).click();await project.press('Escape');
  assert.match(await project.inputValue(),/Auto-évaluation/);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS repeated resizes, delayed Grist startup, desktop/mobile transitions, one search and three intact filters without reload');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
