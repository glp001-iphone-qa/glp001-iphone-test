/* Psychology Room progressive enhancement. Public content only; no storage or network. */
(() => {
 'use strict';
 const pa=document.documentElement.lang==='pa';
 const t=(en,punjabi)=>pa?punjabi:en;
 const params=new URLSearchParams(location.search);
 // The isolated preview may supply its existing shared appearance controller.
 // Only the reader's explicit theme action delegates a preference write to it.
 const shared=window.GLP_APPEARANCE?.previewShared?window.GLP_APPEARANCE:null;
 let theme=shared?(shared.get()==='day'?'day':'night'):(params.get('theme')==='day'?'day':'night');
 const applyTheme=()=>{
  if(shared){params.set('theme',theme);history.replaceState(null,'',location.pathname+'?'+params+location.hash);}
  document.documentElement.dataset.theme=theme;
  const button=document.querySelector('[data-theme-toggle]');
  if(button){button.textContent=theme==='day'?t('Night view','ਰਾਤ ਦਾ ਰੂਪ'):t('Day view','ਦਿਨ ਦਾ ਰੂਪ');}
  document.querySelectorAll('a[data-room-link],a[data-language]').forEach(a=>{
   const url=new URL(a.href,location.href);url.searchParams.set('theme',theme);
   if(['simple','detail','study'].includes(params.get('depth')))url.searchParams.set('depth',params.get('depth'));
   a.href=url.pathname+url.search+url.hash;
  });
 };
 document.querySelector('[data-theme-toggle]')?.addEventListener('click',()=>{
  theme=theme==='day'?'night':'day';params.set('theme',theme);
  history.replaceState(null,'',location.pathname+'?'+params+location.hash);
  if(shared)shared.set(theme==='day'?'day':'amrit');else applyTheme();
 });applyTheme();
 if(shared)addEventListener('glp:appearance',()=>{
  theme=shared.get()==='day'?'day':'night';params.set('theme',theme);
  history.replaceState(null,'',location.pathname+'?'+params+location.hash);applyTheme();
 });

 const panels=[...document.querySelectorAll('[data-depth-section]')];
 const setDepth=(requested,update=false)=>{
  const depth=['simple','detail','study'].includes(requested)?requested:'simple';
  params.set('depth',depth);
  panels.forEach(el=>{el.hidden=el.dataset.depthSection!==depth;});
  document.querySelectorAll('[data-depth]').forEach(el=>el.setAttribute('aria-current',String(el.dataset.depth===depth)));
  const announcement=document.querySelector('[data-depth-status]');
  if(announcement)announcement.textContent={simple:t('Simple reading selected.','ਸੌਖਾ ਪੱਧਰ ਚੁਣਿਆ ਗਿਆ।'),detail:t('More detail selected.','ਹੋਰ ਵੇਰਵਾ ਚੁਣਿਆ ਗਿਆ।'),study:t('Deeper study selected.','ਡੂੰਘਾ ਅਧਿਐਨ ਚੁਣਿਆ ਗਿਆ।')}[depth];
  if(update){params.set('depth',depth);history.pushState(null,'',location.pathname+'?'+params+'#reading');}
  applyTheme();
 };
 if(panels.length){
  setDepth(params.get('depth')||location.hash.slice(1));
  document.querySelectorAll('[data-depth]').forEach(a=>a.addEventListener('click',event=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   event.preventDefault();setDepth(a.dataset.depth,true);
  }));
  addEventListener('popstate',()=>{const now=new URLSearchParams(location.search);for(const key of [...params.keys()])params.delete(key);now.forEach((value,key)=>params.set(key,value));theme=shared?(shared.get()==='day'?'day':'night'):(now.get('theme')==='day'?'day':'night');setDepth(now.get('depth'));});
 }

 const query=document.querySelector('[data-search]');
 if(query){
  const rows=[...document.querySelectorAll('[data-search-row]')];
  const status=document.querySelector('[data-search-status]');
  const directory=document.querySelector('[data-directory]');
  const normalize=s=>s.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();
  const filter=()=>{
   const words=normalize(query.value).split(' ').filter(Boolean);
   let visible=0;
   rows.forEach(row=>{const haystack=normalize(row.dataset.searchRow);row.hidden=!words.every(word=>haystack.includes(word));if(!row.hidden)visible++;});
   if(words.length&&directory)directory.open=true;
   status.textContent=words.length?(visible?t(`${visible} of ${rows.length} lessons`,`${rows.length} ਵਿੱਚੋਂ ${visible} ਪਾਠ`):t('No matching lessons. Try a shorter term or clear the search.','ਕੋਈ ਪਾਠ ਨਹੀਂ ਮਿਲਿਆ। ਛੋਟਾ ਸ਼ਬਦ ਅਜ਼ਮਾਓ ਜਾਂ ਖੋਜ ਸਾਫ਼ ਕਰੋ।')):'';
  };
  query.addEventListener('input',filter);
  document.querySelector('[data-clear-search]')?.addEventListener('click',()=>{query.value='';filter();query.focus();});
  const initial=params.get('q');if(initial){query.value=initial.slice(0,150);filter();}
 }

 const writing=document.querySelector('[data-writing]');
 if(!writing)return;
 const status=document.querySelector('[data-practice-status]');
 const selector=document.querySelector('[data-prompt-select]');
 const promptText=document.querySelector('[data-prompt-text]');
 const undoButton=document.querySelector('[data-undo]');
 const dialog=document.querySelector('[data-import-dialog]');
 let undo=null,pending=null,dirty=false,entry=null,downloadSequence=0;
 const say=message=>{status.textContent=message;};
 const choosePrompt=()=>{promptText.textContent=selector.options[selector.selectedIndex].dataset.prompt;};
 const touch=()=>{const now=new Date().toISOString();if(entry)entry.updatedAt=now;else entry={createdAt:now,language:pa?'pa':'en'};};
 const snapshot=()=>({writing:writing.value,prompt:promptText.textContent,dirty,entry:entry?{...entry}:null});
 const restorePrompt=text=>{
  const existing=[...selector.options].find(option=>option.dataset.prompt===text);
  if(existing){selector.value=existing.value;}
  else{const option=document.createElement('option');option.value='imported';option.textContent=t('Saved prompt','ਰੱਖਿਆ ਹੋਇਆ ਸਵਾਲ');option.dataset.prompt=text;selector.querySelector('[value="imported"]')?.remove();selector.append(option);selector.value='imported';}
  choosePrompt();
 };
 selector.addEventListener('change',()=>{choosePrompt();if(writing.value){touch();dirty=true;}});choosePrompt();
 writing.addEventListener('input',()=>{touch();dirty=Boolean(writing.value);say(t('Writing stays in this tab until you download it.','ਲਿਖਤ ਡਾਊਨਲੋਡ ਕਰਨ ਤੱਕ ਇਸ ਟੈਬ ਵਿੱਚ ਰਹਿੰਦੀ ਹੈ।'));});
 addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
 document.querySelector('[data-clear-writing]').addEventListener('click',()=>{
  undo=snapshot();writing.value='';dirty=false;entry=null;undoButton.disabled=!undo.writing;say(t('Cleared. Undo is available until another clear or import.','ਸਾਫ਼ ਹੋ ਗਿਆ। ਅਗਲੀ ਸਫ਼ਾਈ ਜਾਂ ਆਯਾਤ ਤੱਕ ਵਾਪਸ ਲਿਆ ਸਕਦੇ ਹੋ।'));writing.focus();
 });
 undoButton.addEventListener('click',()=>{if(!undo)return;writing.value=undo.writing;restorePrompt(undo.prompt);dirty=undo.dirty;entry=undo.entry;undo=null;undoButton.disabled=true;say(t('Writing and prompt restored.','ਲਿਖਤ ਅਤੇ ਸਵਾਲ ਵਾਪਸ ਆ ਗਏ।'));writing.focus();});
 const download=(format)=>{
  if(!writing.value.trim()){say(t('Write something before downloading.','ਡਾਊਨਲੋਡ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਕੁਝ ਲਿਖੋ।'));writing.focus();return;}
  if(!entry)touch();
  const record={schema:'glp.psychology.reflection.v1',...entry,prompt:promptText.textContent,writing:writing.value};
  const data=format==='json'?JSON.stringify(record,null,2):`${t('Psychology Room reflection','ਮਨੋਵਿਗਿਆਨ ਕਮਰੇ ਦੀ ਵਿਚਾਰ-ਲਿਖਤ')}\n${record.prompt}\n\n${record.writing}\n`;
  const url=URL.createObjectURL(new Blob([data],{type:format==='json'?'application/json;charset=utf-8':'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='psychology-reflection-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+(++downloadSequence)+'.'+format;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  dirty=false;say(t('Download requested. Keep the file somewhere private; it is not encrypted.','ਡਾਊਨਲੋਡ ਦੀ ਬੇਨਤੀ ਹੋ ਗਈ। ਫ਼ਾਈਲ ਨਿੱਜੀ ਥਾਂ ਰੱਖੋ; ਇਹ ਇਨਕ੍ਰਿਪਟ ਨਹੀਂ ਹੈ।'));
 };
 document.querySelector('[data-download-json]').addEventListener('click',()=>download('json'));
 document.querySelector('[data-download-text]').addEventListener('click',()=>download('txt'));
 const replaceWriting=()=>{
  if(!pending)return;undo=snapshot();undoButton.disabled=!undo.writing;writing.value=pending.writing;dirty=false;
  entry=pending.entry;
  restorePrompt(pending.prompt);
  pending=null;say(t('Reflection opened locally. Nothing was uploaded.','ਵਿਚਾਰ-ਲਿਖਤ ਇਸ ਡਿਵਾਈਸ ਉੱਤੇ ਖੁੱਲ੍ਹ ਗਈ। ਕੁਝ ਅੱਪਲੋਡ ਨਹੀਂ ਹੋਇਆ।'));writing.focus();
 };
 document.querySelector('[data-import]').addEventListener('change',async event=>{
  const input=event.target,file=input.files?.[0];if(!file)return;
  try{
   if(file.size>200000)throw Error('size');
   const record=JSON.parse(await file.text());
   const validDate=value=>typeof value==='string'&&value.length<=40&&/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/.test(value)&&Number.isFinite(Date.parse(value));
   if(!record||Array.isArray(record)||Object.getPrototypeOf(record)!==Object.prototype||record.schema!=='glp.psychology.reflection.v1'||typeof record.writing!=='string'||record.writing.length>30000||typeof record.prompt!=='string'||record.prompt.length>3000||!validDate(record.createdAt)||!['en','pa'].includes(record.language)||('updatedAt' in record&&!validDate(record.updatedAt))||Object.keys(record).some(k=>!['schema','createdAt','updatedAt','language','prompt','writing'].includes(k)))throw Error('shape');
   pending={writing:record.writing,prompt:record.prompt,entry:{createdAt:record.createdAt,language:record.language,...('updatedAt' in record?{updatedAt:record.updatedAt}:{})}};
   if(writing.value){dialog.showModal();}else{replaceWriting();}
  }catch{pending=null;say(t('This file could not be opened. Choose a Psychology Room JSON reflection under 200 KB, with no more than 30,000 characters.','ਇਹ ਫ਼ਾਈਲ ਨਹੀਂ ਖੁੱਲ੍ਹੀ। ਮਨੋਵਿਗਿਆਨ ਕਮਰੇ ਦੀ 200 KB ਤੋਂ ਛੋਟੀ JSON ਵਿਚਾਰ-ਲਿਖਤ ਚੁਣੋ, ਜਿਸ ਵਿੱਚ 30,000 ਤੋਂ ਵੱਧ ਅੱਖਰ ਨਾ ਹੋਣ।'));}
  finally{input.value='';}
 });
 document.querySelector('[data-import-confirm]').addEventListener('click',()=>{dialog.close();replaceWriting();});
 document.querySelector('[data-import-cancel]').addEventListener('click',()=>{pending=null;dialog.close();});
 dialog.addEventListener('cancel',()=>{pending=null;});
})();
