/* Same-origin, per-window bridge. Only the original widget talks to Grist. */
window.NoteWindows = (() => {
  const protocol='grist-note-window-v1', token=new URLSearchParams(location.search).get('noteWindow');
  const sessions=new Map(), pending=new Map();let sequence=0, bootstrap=null, options=[], localOptions={}, checkpoint=null;
  const child=!!token;
  const errorText='La connexion au widget Grist d’origine est indisponible. Le brouillon local reste récupérable dans Grist.';
  function request(method,args=[]) {
    if(!window.opener || window.opener.closed)return Promise.reject(Error(errorText));
    const id=++sequence;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(id);reject(Error(errorText));},20000);
      pending.set(id,{resolve,reject,timer});
      window.opener.postMessage({protocol,token,id,method,args},location.origin);
    });
  }
  function session() {return bootstrap ||= request('session');}
  window.addEventListener('message',async event=>{
    const message=event.data;
    if(event.origin!==location.origin || message?.protocol!==protocol)return;
    if(child) {
      if(event.source!==window.opener || message.token!==token || message.response!==true)return;
      const task=pending.get(message.id);if(!task)return;pending.delete(message.id);clearTimeout(task.timer);
      message.error?task.reject(Error(message.error)):task.resolve(message.value);return;
    }
    const entry=sessions.get(message.token);
    if(!entry || entry.window!==event.source || message.response || !Number.isSafeInteger(message.id))return;
    let value,error;
    try {
      if(message.method==='session')value=entry.payload;
      else if(message.method==='ready') {
        if(!entry.ready){entry.service.release();entry.ready=true;clearTimeout(entry.timer);clearInterval(entry.watch);}value=true;
      } else if(message.method==='checkpoint') {
        if(entry.ready && message.args?.[0]) {entry.payload={...entry.payload,...message.args[0]};entry.key=entry.payload.record?.id?'notes:'+entry.payload.record.id:entry.key;
          if(message.args[0].dirty===false)await entry.service.changed?.();}
        value=true;
      } else if(Object.hasOwn(entry.service,message.method) && ['ping','getOption','getDocName','fetchTable','applyUserActions'].includes(message.method) && typeof entry.service[message.method]==='function')value=await entry.service[message.method](...(message.args||[]),entry.ready);
      else throw Error('Commande de fenêtre non autorisée.');
    }catch(e){error=e.message;}
    try {event.source.postMessage({protocol,token:message.token,id:message.id,response:true,value,error},event.origin);}catch{}
  });
  function focus(key) {
    for(const [id,entry] of sessions) {
      if(entry.window.closed){clearTimeout(entry.timer);clearInterval(entry.watch);sessions.delete(id);continue;}
      if(entry.key===key){entry.window.focus();return true;}
    }
    return false;
  }
  function active() {
    for(const entry of sessions.values())if(entry.ready && !entry.window.closed)return true;
    return false;
  }
  function open(payload,service) {
    const key=payload.record?.id?'notes:'+payload.record.id:'new:'+crypto.randomUUID();
    if(focus(key))return false;
    const id=crypto.randomUUID(), url=new URL(location.href);url.searchParams.set('noteWindow',id);url.hash='';
    let popup;try{popup=window.open(url.href,'_blank','popup,width=1200,height=900');}catch{}
    if(!popup)throw Error('La fenêtre a été bloquée. Autorisez les fenêtres surgissantes pour ce widget, puis réessayez.');
    const entry={window:popup,payload,service,key,ready:false};sessions.set(id,entry);
    entry.timer=setTimeout(()=>{if(!entry.ready){clearInterval(entry.watch);service.failed();sessions.delete(id);}},60000);
    entry.watch=setInterval(()=>{if(popup.closed && !entry.ready){clearTimeout(entry.timer);clearInterval(entry.watch);service.failed();sessions.delete(id);}},500);
    return true;
  }
  if(child) {
    document.documentElement.classList.add('note-window');
    const notify=()=>options.forEach(cb=>cb(structuredClone(localOptions)));
    window.grist={ready(){},onRecords(){},selectedTable:{getTableId:async()=>null},
      onOptions(cb){options.push(cb);session().then(data=>{localOptions={...data.options,...localOptions};cb(structuredClone(localOptions));}).catch(()=>{});},
      getOption:async key=>{
        // Configuration reads and the options notification share the canonical host snapshot.
        const initial=await session();
        if(Object.hasOwn(localOptions,key))return structuredClone(localOptions[key]);
        if(Object.hasOwn(initial.options,key))return structuredClone(initial.options[key]);
        return request('getOption',[key]);
      },
      setOption:async(key,value)=>{localOptions[key]=structuredClone(value);notify();},
      docApi:{fetchTable:table=>request('fetchTable',[table]),getDocName:()=>request('getDocName'),
        applyUserActions:actions=>request('applyUserActions',[actions])},
    };
    window.addEventListener('pagehide',()=>{if(checkpoint)request('checkpoint',[checkpoint()]).catch(()=>{});});
  }
  return {child,open,focus,active,session,ready:()=>request('ready'),
    setCheckpoint:fn=>{checkpoint=fn;}, checkpoint:()=>checkpoint?request('checkpoint',[checkpoint()]):Promise.resolve(),
    connected:()=>request('ping'),
  };
})();
