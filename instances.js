/* Instance defaults are copied into meetings, never shared editable state. */
window.createInstanceManager = ctx => {
  const key = 'projectWorkspaceInstancesV1';
  const labels = { title:'Titre', internal:'Membres internes', external:'Membres externes', owner:'Responsable', archive:'Archive' };
  let settings = {}, records = [], table = '', mappingDraft = null;
  const aliases={internal:['Membres_internes','Participants_internes','MembresInternes'],external:['Membres_externes','Participants_externes','MembresExternes'],owner:['Responsable'],archive:['Archive']};
  const ids = v => (Array.isArray(v) ? v.filter(x => x !== 'L') : [v]).map(Number).filter(x => x > 0);
  const element = (tag, text) => { const e=document.createElement(tag); if(text) e.textContent=text; return e; };
  async function read() {
    const reference=ctx.reference();
    if (!/^Ref(List)?:/.test(reference?.type || '')) throw Error('Mappez Réunions → Instance vers une table dédiée Instances.');
    table=reference.type.split(':')[1];
    if (ctx.protectedTable(table)) throw Error('Utilisez une table dédiée aux instances.');
    const stored=await grist.getOption(key);
    settings=stored?.table===table ? stored.fields || {} : {};
    const cols=ctx.columns(table);
    if (!Object.hasOwn(settings,'title')) settings.title=ctx.nameColumn()?.colId || '';
    for (const [field,names] of Object.entries(aliases)) if (!Object.hasOwn(settings,field)) {
      const match=cols.find(c=>names.some(n=>ctx.normalize(n)===ctx.normalize(c.colId)) && valid(field,c));
      if(match) settings[field]=match.colId;
    }
    records=ctx.rows(await grist.docApi.fetchTable(table));
  }
  function valid(field,c,team=ctx.teamTable()) {
    return c && !c.isFormula && (field==='internal' ? c.type==='RefList:'+team
      : field==='owner' ? c.type==='Ref:'+team : field==='archive' ? c.type==='Bool' : c.type==='Text');
  }
  function check(fields=settings,target=table,team=ctx.teamTable()) {
    for(const [field,id] of Object.entries(fields)) if(id && !valid(field,ctx.columns(target).find(c=>c.colId===id),team)) throw Error('Vérifiez le mapping Instances : '+labels[field]);
    if(!fields.title) throw Error('Mappez le titre de l’instance dans le mapping général.');
    const mapped=Object.values(fields).filter(Boolean);
    if(new Set(mapped).size!==mapped.length) throw Error('Chaque champ Instance doit utiliser une colonne distincte.');
  }
  function renderMapping(container, reference, team) {
    const block=element('fieldset');block.dataset.instanceMapping='';block.append(element('legend','Instances'));
    container.append(block);
    const target=/^Ref(List)?:/.test(reference?.type || '') ? reference.type.split(':')[1] : '';
    if(!target) {block.append(element('p','Mappez Réunions → Instance vers une table dédiée pour configurer ses colonnes ici.'));return;}
    block.append(element('p','Table : '+target+' — définie par la référence Réunions → Instance.'));
    if(!mappingDraft || mappingDraft.table!==target) {
      const fields=target===table?structuredClone(settings):{};
      const cols=ctx.columns(target);
      if(!Object.hasOwn(fields,'title')) {
        const title=cols.find(c=>c.id===Number(reference.visibleCol) && valid('title',c,team)) ||
          cols.find(c=>['titre','nom','libelle','instance'].includes(ctx.normalize(c.colId)) && valid('title',c,team));
        fields.title=title?.colId || '';
      }
      for(const [field,names] of Object.entries(aliases)) if(!Object.hasOwn(fields,field)) {
        fields[field]=cols.find(c=>names.some(n=>ctx.normalize(n)===ctx.normalize(c.colId)) && valid(field,c,team))?.colId || '';
      }
      mappingDraft={table:target,fields};
    }
    for(const [field,labelText] of Object.entries(labels)) {
      const label=element('label',labelText+(field==='title'?' *':'')), select=element('select');
      select.dataset.instanceField=field;select.setAttribute('aria-label','Instances · '+labelText);
      select.add(new Option('— Non mappé —',''));
      ctx.columns(target).filter(c=>valid(field,c,team)).forEach(c=>select.add(new Option(c.label||c.colId,c.colId)));
      const chosen=mappingDraft.fields[field]||'';
      if(chosen && !Array.from(select.options).some(o=>o.value===chosen))select.add(new Option(chosen+' (colonne incompatible ou absente)',chosen));
      select.value=chosen;select.onchange=()=>{mappingDraft.fields[field]=select.value;};
      label.append(select);block.append(label);
    }
    block.append(element('small','Enregistrez avec le bouton commun Enregistrer le mapping. Les membres et l’archivage se gèrent depuis Réunions.'));
  }
  function mappingConfig(reference,team,usedTables) {
    const target=/^Ref(List)?:/.test(reference?.type || '') ? reference.type.split(':')[1] : '';
    if(!target)return null;
    if(usedTables.includes(target))throw Error('Instances : utilisez une table distincte des autres objets.');
    if(!mappingDraft || mappingDraft.table!==target)throw Error('Instances : vérifiez la configuration dans le mapping général.');
    // An entirely unmapped optional section must not block an existing document.
    if(!Object.values(mappingDraft.fields).some(Boolean))return {table:target,fields:{...mappingDraft.fields}};
    check(mappingDraft.fields,target,team);
    return structuredClone(mappingDraft);
  }
  async function saveMapping(config) {
    if(config)await ctx.setOption(key,config);
    mappingDraft=null;
  }
  const archived = id => !!settings.archive && !!records.find(r=>r.id===Number(id))?.[settings.archive];
  async function open() {
    if(ctx.editing()) {ctx.message('Enregistrez ou annulez la réunion avant de gérer les instances.');return;}
    const dialog=element('dialog');dialog.className='instances-dialog';dialog.setAttribute('aria-label','Gérer les instances');
    const heading=element('h2','Gérer les instances'), close=element('button','Fermer');close.type='button';close.onclick=()=>dialog.close();
    const status=element('p');status.setAttribute('role','status');
    const configure=element('button','Configurer le mapping');configure.type='button';
    configure.onclick=()=>{dialog.close();ctx.openMapping();};
    dialog.append(heading,close,status);if(ctx.canConfigure())dialog.append(configure); document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
    if(!ctx.writable()) status.textContent='Lecture seule : activez le mode Édition avant d’ouvrir cette vue pour enregistrer des modifications.';
    try {
      await ctx.refreshMetadata(); await read();
      const mappingHint=element('p','Les colonnes des instances se configurent dans Mapping → Instances.');
      if(ctx.canConfigure())dialog.append(mappingHint);
      const explanation=element('p','Les membres sont copiés dans les nouvelles séances. Les modifications d’une instance ne changent pas les réunions existantes.');dialog.append(explanation);
      const listLabel=element('label','Instance'), list=element('select');list.setAttribute('aria-label','Instance');listLabel.append(list);dialog.append(listLabel);
      const fields=element('div'), inputs={};let snapshot=null, observers=[];
      function drawList(selected='') {
        list.replaceChildren(new Option('Créer une instance…',''));
        records.slice().sort((a,b)=>String(a[settings.title]).localeCompare(String(b[settings.title]),'fr')).forEach(r=>list.add(new Option((r[settings.title]||'#'+r.id)+(archived(r.id)?' (archivée)':''),r.id)));
        list.value=selected;
      }
      function drawFields() {
        observers.forEach(o=>o.disconnect());observers=[];fields.replaceChildren();snapshot=records.find(r=>r.id===Number(list.value));
        for(const [field,column] of Object.entries(settings)) {
          if(!column)continue;
          const label=element('label',labels[field]), input=element(field==='internal'||field==='owner'?'select':field==='external'?'textarea':'input');
          input.setAttribute('aria-label',labels[field]);
          if(field==='internal'||field==='owner') {
            input.multiple=field==='internal';input.add(new Option('— Aucun —',''));
            const selected=ids(snapshot?.[column]);
            ctx.people().forEach(p=>{const o=new Option(p.label,p.id);o.selected=selected.includes(p.id);input.add(o);});
          } else if(field==='archive') {input.type='checkbox';input.checked=!!snapshot?.[column];}
          else input.value=snapshot?.[column]||'';
          inputs[field]=input;label.append(input);fields.append(label);
          if(field==='internal'||field==='owner') observers.push(ctx.searchableSelect(input,{label:labels[field],listId:'instance-'+field}));
        }
      }
      const save=element('button','Enregistrer l’instance');save.type='button';dialog.append(fields,save);
      list.onchange=drawFields;
      drawList();drawFields();
      save.disabled=!ctx.writable();
      save.onclick=async()=>{
        if(!ctx.writable())return;save.disabled=true;status.textContent='Enregistrement…';
        try {
          await ctx.refreshMetadata();
          if(ctx.reference()?.type.split(':')[1]!==table) throw Error('Le mapping Instance a changé. Rouvrez cette vue.');
          check();const fieldsToSave={};
          for(const [field,column] of Object.entries(settings)) if(column) {
            const input=inputs[field];fieldsToSave[column]=field==='internal'?['L',...Array.from(input.selectedOptions).map(o=>Number(o.value)).filter(Boolean)]
              :field==='owner'?Number(input.value)||0:field==='archive'?input.checked:input.value.trim();
          }
          if(!fieldsToSave[settings.title])throw Error('Saisissez un titre.');
          const fresh=ctx.rows(await grist.docApi.fetchTable(table));
          if(snapshot) {const current=fresh.find(r=>r.id===snapshot.id);if(!current || Object.values(settings).filter(Boolean).some(c=>JSON.stringify(current[c])!==JSON.stringify(snapshot[c])))throw Error('Instance modifiée depuis son ouverture. Fermez puis rouvrez cette vue.');}
          else if(fresh.some(r=>ctx.normalize(r[settings.title])===ctx.normalize(fieldsToSave[settings.title])))throw Error('Une instance porte déjà ce titre. Sélectionnez-la dans la liste.');
          await grist.docApi.applyUserActions([[snapshot?'UpdateRecord':'AddRecord',table,snapshot?.id??null,fieldsToSave]]);
          await read();ctx.updateReferences(table,records);drawList();drawFields();status.textContent='Instance enregistrée.';
        }catch(e){status.textContent='Enregistrement impossible : '+e.message;}finally{save.disabled=false;}
      };
      dialog.addEventListener('close',()=>observers.forEach(o=>o.disconnect()),{once:true});
    }catch(e){status.textContent=e.message;}
  }
  async function attach(form,isNew) {
    const select=form.elements.namedItem('Instance');if(!select || !/^Ref(List)?:/.test(ctx.reference()?.type || ''))return;
    try {
      await ctx.refreshIdentity();await read();check();if(!select.isConnected || form.elements.namedItem('Instance')!==select)return;
      const original=new Set(Array.from(select.selectedOptions).map(o=>o.value));
      const me=ctx.identity();let all=false;
      const picker=select.closest('.reference-picker');if(!picker)return;
      function filter() {
        for(const o of select.options) {
          const row=records.find(r=>r.id===Number(o.value));
          const mine=row && (ids(row[settings.internal]).includes(me)||ids(row[settings.owner]).includes(me));
          o.hidden=!!o.value && ((!isNew && original.has(o.value))?false:archived(o.value)||isNew&&!all&&!mine);
        }
      }
      filter();
      if(isNew) {
        const label=element('label'), box=element('input');box.type='checkbox';box.checked=all;
        box.setAttribute('aria-label','Tout afficher');box.onchange=()=>{all=box.checked;filter();select.dispatchEvent(new Event('change',{bubbles:true}));};
        label.append(box,document.createTextNode('Tout afficher'));
        if(!me) label.append(element('small','Compte non identifié : cochez Tout afficher pour choisir une instance.'));
        picker.addEventListener('pickerdraw',e=>{if(!label.isConnected)e.detail.prepend(label);});
      }
      let previous=select.value;
      function state() {return ['ParticipantsInternes','ParticipantsExternes'].map(f=>{
        const c=form.elements.namedItem(f);return c?.multiple?Array.from(c.selectedOptions).map(o=>o.value):c?.value||'';
      });}
      let baseline=JSON.stringify(state());
      select.addEventListener('change',()=>{
        if(!isNew || previous===select.value)return;
        if(JSON.stringify(state())!==baseline && !confirm('Remplacer les participants saisis par les membres de cette instance ?')) {previous=select.value;return;}
        const selected=Array.from(select.selectedOptions).map(o=>records.find(r=>r.id===Number(o.value))).filter(Boolean);
        const internal=form.elements.namedItem('ParticipantsInternes'), external=form.elements.namedItem('ParticipantsExternes');
        if(internal && settings.internal && !internal.disabled) {
          const members=new Set(selected.flatMap(r=>ids(r[settings.internal])));
          Array.from(internal.options).forEach(o=>o.selected=members.has(Number(o.value)));internal.dispatchEvent(new Event('change',{bubbles:true}));
        }
        if(external && settings.external && !external.disabled) {external.value=[...new Set(selected.map(r=>r[settings.external]).filter(Boolean))].join('\n');external.dispatchEvent(new Event('input',{bubbles:true}));}
        previous=select.value;baseline=JSON.stringify(state());
      });
      // Forwarding may already have selected an instance when the form opened.
      if(isNew && select.value) {previous='';select.dispatchEvent(new Event('change',{bubbles:true}));}
      picker.dispatchEvent(new Event('pickerclose'));
    }catch(e){ctx.message('Instances : '+e.message);}
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-manage-instances]'))open();});
  function defaultsFor(instance) {
    const selected=ids(instance).map(id=>records.find(r=>r.id===id)).filter(Boolean);
    if(!selected.length)return {};
    return {
      ...(settings.internal ? {ParticipantsInternes:['L',...new Set(selected.flatMap(r=>ids(r[settings.internal])))]} : {}),
      ...(settings.external ? {ParticipantsExternes:[...new Set(selected.map(r=>r[settings.external]).filter(Boolean))].join('\n')} : {}),
    };
  }
  return {attach,archived,defaultsFor,renderMapping,mappingConfig,saveMapping,resetMapping:()=>{mappingDraft=null;}, refresh:async()=>{if(/^Ref(List)?:/.test(ctx.reference()?.type || '')) await read();}};
};
