/* One compact filter row; existing controls keep their IDs, state and handlers. */
(() => {
  const $=id=>document.getElementById(id), bar=document.querySelector('#filterPanel > .filters');
  const advanced=$('advancedFilters'), sorting=$('hierarchySortSettings');
  const appearance=document.createElement('details');appearance.id='displaySettings';
  appearance.innerHTML='<summary>Affichage</summary><div></div>';
  const appearanceContent=appearance.lastElementChild;
  for(const [id,label] of [['showArchived','Archivés'],['showClosed','Terminés / annulés']]) {
    const input=$(id), wrapper=input.closest('label');
    wrapper.replaceChildren(input,document.createTextNode(label));appearanceContent.append(wrapper);
  }
  const more=document.createElement('div');more.className='compact-extra-filters';
  for(const id of ['unlinked','overdue']) more.append($(id).closest('label'));
  advanced.querySelector('summary').firstChild.textContent='Filtres ';
  advanced.querySelector('summary').after(more);
  const extraCount=document.createElement('span');
  advanced.querySelector('summary').append(extraCount);
  const menus=[advanced,sorting,appearance];
  for(const menu of menus) {
    const summary=menu.querySelector('summary'), panel=document.createElement('div');
    panel.className='compact-filter-panel';panel.setAttribute('popover','auto');
    panel.setAttribute('aria-label',summary.textContent.trim());panel.setAttribute('role','group');
    for(const node of Array.from(menu.childNodes)) if(node!==summary)panel.append(node);
    menu.append(panel);bar.append(menu);
    const position=()=>{
      if(!panel.matches(':popover-open'))return;
      const rect=summary.getBoundingClientRect(), vv=window.visualViewport;
      const width=Math.min(menu===advanced?620:360,innerWidth-16);
      Object.assign(panel.style,{width:width+'px',left:Math.max(8,Math.min(rect.left,innerWidth-width-8))+'px',
        top:Math.max(8,Math.min(rect.bottom+4,(vv?.height||innerHeight)-Math.min(160,panel.scrollHeight)-8))+'px',
        maxHeight:Math.max(100,(vv?.height||innerHeight)-rect.bottom-12)+'px'});
    };
    menu.addEventListener('toggle',()=>{
      if(menu.open){
        for(const other of menus)if(other!==menu)other.open=false;
        if(!panel.matches(':popover-open'))panel.showPopover();position();
      }else if(panel.matches(':popover-open'))panel.hidePopover();
    });
    panel.addEventListener('toggle',()=>{if(!panel.matches(':popover-open') && menu.open)menu.open=false;});
    window.addEventListener('resize',position);document.addEventListener('scroll',position,true);
    window.visualViewport?.addEventListener('resize',position);
    new MutationObserver(()=>{if(menu.hidden)menu.open=false;}).observe(menu,{attributes:true,attributeFilter:['hidden']});
  }
  const reset=$('resetFilters');reset.replaceChildren(document.createTextNode('×'));reset.title='Effacer les filtres';
  if(!document.body.classList.contains('phone-mode'))bar.append(reset);
  const quickIds=['projectFilter','ownerFilter','statusFilter'];
  function layout() {
    const phone=document.body.classList.contains('phone-mode'), width=document.documentElement.clientWidth;
    if(document.body.classList.contains('personal-view') || document.body.classList.contains('embedded-planning') || phone && !document.body.classList.contains('phone-filters-open')) menus.forEach(menu=>menu.open=false);
    // Grist may replace the initial labels after its asynchronous startup.
    // Always move the current wrappers, never detached startup elements.
    quickIds.forEach((id,i)=>{
      const label=$(id).closest('.quick-filter, label');
      label.classList.add('compact-quick-filter');
      const overflow=!phone && (i===0?width<850:width<1100);
      (overflow?more:bar).append(label);
    });
    // Keep filters before search, then menus and reset; phone search lives in its existing slot.
    const search=$('search').closest('label');
    if(search.parentElement===bar)bar.append(search);
    menus.forEach(menu=>bar.append(menu));
    if(!phone)bar.append(reset);
    indicators();
  }
  layout();window.addEventListener('resize',layout);
  new MutationObserver(layout).observe(document.body,{attributes:true,attributeFilter:['class']});
  $('phoneFilters').addEventListener('click',()=>{if(!document.body.classList.contains('phone-filters-open'))menus.forEach(m=>m.open=false);});
  function indicators() {
    const extra=Array.from(more.querySelectorAll('select.quick-source')).filter(select=>Array.from(select.selectedOptions).some(o=>o.value)).length+
      ['unlinked','overdue'].filter(id=>!$(id).closest('label').hidden && $(id).checked).length;
    extraCount.textContent=extra?($('advancedCount').textContent?' · +'+extra:'('+extra+' actif'+(extra>1?'s':'')+')'):'';
    const count=['showArchived','showClosed'].filter(id=>$(id).checked).length;
    appearance.querySelector('summary').textContent='Affichage'+(count?' · '+count:'');
    const project=$('trackingProjectSort'), child=$('trackingChildSort');
    const short={end:'Fin',start:'Début',priority:'Priorité',title:'Titre',manual:'Manuel'};
    sorting.querySelector('summary').textContent='Trier · '+(short[project.value]||'Titre')+' / '+(short[child.value]||'Fin');
    sorting.querySelector('summary').title='Projets : '+(project.selectedOptions[0]?.textContent||'Titre')+' ; niveaux inférieurs : '+(child.selectedOptions[0]?.textContent||'Date de fin');
  }
  new MutationObserver(indicators).observe(more,{childList:true,subtree:true});
  new MutationObserver(indicators).observe($('advancedCount'),{childList:true});
  document.addEventListener('change',indicators);new MutationObserver(indicators).observe($('trackingProjectSort'),{childList:true});
  indicators();
})();
