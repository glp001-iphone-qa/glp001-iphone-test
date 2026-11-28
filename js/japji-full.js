/* GLP-001 0.8: one persistent scripture document; depth never owns the guide clock. */
(async () => {
'use strict';
// The reader restores its own occurrence-relative anchor, not a browser
// pixel offset from a possibly different heading layout.
if('scrollRestoration' in history)history.scrollRestoration='manual';
const $=id=>document.getElementById(id),C=window.GLPContinuousCore,data=window.GLP_FULL_JAPJI,old=window.GURBANI_CONTENT;
function downloadLearning(text,filename='Gurbani-learning.json'){
 const blob=new Blob([text],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function exportOriginalLearning(){
 // This path deliberately performs no normalization, writing or scripture access.
 try{if(!window.GLP_LEARNING)throw Error('Backup module unavailable');downloadLearning(window.GLP_LEARNING.exportAll(window.localStorage));$('status').textContent='Original learning backup prepared.';return true;}
 catch(_){$('status').textContent='Could not prepare a backup. Do not clear site data.';return false;}
}
const sourceRoot=$('continuous-reader'),sourceControls=[...document.querySelectorAll('button,input,select')].map(node=>[node,node.disabled]),sourceFooter=document.querySelector('.end-note');
sourceRoot.dataset.sourceIntegrity='checking';sourceRoot.setAttribute('aria-busy','true');sourceRoot.textContent='Checking original scripture…';sourceControls.forEach(([node])=>{node.disabled=true;});if(sourceFooter)sourceFooter.hidden=true;
try{
 if(!C||!window.GLPSourceIntegrity)throw Error('The verification module is unavailable.');
 window.GLP_SOURCE_INTEGRITY_RECEIPT=await window.GLPSourceIntegrity.verify('japji',data);
}catch(error){
 sourceRoot.dataset.sourceIntegrity='failed';sourceRoot.setAttribute('aria-busy','false');sourceRoot.setAttribute('role','alert');sourceRoot.textContent='The original scripture could not be verified, so it has not been displayed. Your saved learning has not been changed.';
 const recovery=document.createElement('section'),advice=document.createElement('p'),backup=document.createElement('button'),result=document.createElement('p');
 recovery.className='coverage-note';advice.textContent='Export your learning before attempting recovery. A normal reload may still use a damaged offline copy. Do not clear website data or remove the installed app until you have checked your backup.';
 backup.type='button';backup.id='source-failure-export';backup.textContent='Export original learning';result.setAttribute('role','status');
 backup.addEventListener('click',()=>{result.textContent=exportOriginalLearning()?'Backup download requested. Keep the file and check it before removing any site data.':'Backup unavailable. Do not clear site data.';});
 recovery.append(advice,backup,result);sourceRoot.append(recovery);$('status').textContent='Scripture verification failed. Original learning export remains available.';return;
}
sourceRoot.dataset.sourceIntegrity='verified';sourceRoot.setAttribute('aria-busy','false');sourceRoot.textContent='';sourceControls.forEach(([node,disabled])=>{node.disabled=disabled;});if(sourceFooter)sourceFooter.hidden=false;
const units=data.units,model=C.flatten(units),lines=model.lines,KEY='glp001.continuous.v2',LEGACY='glp001.fullJapji.v1',L=window.GLP_LEARNING;
L.configureContinuous(C,model,units);
if(lines.length!==385){$('continuous-reader').textContent='The scripture package has an unexpected line count.';return;}
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{try{const v=new URL(u);return v.protocol==='https:'?v.href:'#';}catch(_){return '#';}};
const a=(u,label)=>'<a href="'+h(safeUrl(u))+'" target="_blank" rel="noopener noreferrer">'+h(label)+' ↗</a>';
let raw=null,storageOK=true,storageDamaged=false,state;
const protectedStorage=L.protectRetained({
 getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)
});
function loadLearning(){
 const saved=protectedStorage.getItem(KEY)||localStorage.getItem(LEGACY);
 raw=saved?JSON.parse(saved):null;
 if(saved&&(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw.version!=null&&raw.version!==2)||(raw.schemaVersion!=null&&![1,2].includes(raw.schemaVersion))))throw Error('Newer schema');
 state=C.normalise(raw,model,units);
 // Archive retained items before the reader can write a normalized v2 state.
 if(navigator.locks?.request)L.archiveRetained(localStorage,state.keptAside);
}
try{if(navigator.locks?.request)await navigator.locks.request(KEY+':write',loadLearning);else loadLearning();}
catch(_){storageOK=false;storageDamaged=true;state=state||C.normalise(null,model,units);}
let playing=false,following=true,started=false,finished=false,raf=0,deadline=0,persistTimer=0;
let quietMode=false,roomySpacing=false,pageSuspended=false,returnFrame=0;
let afterModalClose=null,modalReturn=null,dialogFocus=null,paintedIndex=-1,paintedTokens=[],scrollTimer=0,importCandidate=null,programmaticUntil=0;
const shared=window.GLP_SHARED_LEARNING.create({storage:protectedStorage,locks:navigator.locks,key:KEY,normalise:s=>C.normalise(s,model,units),seed:state});
let pendingNotes={},pendingBookmarks={},pendingPreferences={},saveChain=Promise.resolve(),notePermit=null,noteGeneration=0;
function refreshLearning(saved){state.notes={...saved.notes,...pendingNotes};const marks=new Set(saved.bookmarks);for(const [id,on] of Object.entries(pendingBookmarks))on?marks.add(id):marks.delete(id);state.bookmarks=[...marks];state.keptAside=C.mergeKeptAside(saved.keptAside);updateDock();updateRecoveryNotice();}
function releaseNote(){noteGeneration++;const permit=notePermit;if(permit)persist(true).then(()=>{if(notePermit===permit&&!Object.keys(pendingNotes).length){notePermit=null;permit.release();}});}
started=state.hasGuided;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),explanations=new Map();
const p2=units.find(u=>u.id==='pauri02');
p2.lines.forEach((line,i)=>{const prior=old?.scripture?.lines?.[i];if(prior?.text===line.text&&old.explanations[prior.id])explanations.set(line.id,old.explanations[prior.id]);});

const lessons=window.GLP_JAPJI_LESSONS.lessons;
for(const e of (window.GLP_LINE_MEANINGS||[]))if(model.byId.has(e.id)&&!explanations.has(e.id))explanations.set(e.id,e);
function paragraphs(value){return (Array.isArray(value)?value:[value]).filter(Boolean).map(t=>'<p>'+h(t)+'</p>').join('');}
function unitLesson(u){const e=lessons[u.id];if(!e)return '';
 return '<div class="unit-lesson"><p class="draft-label">ORIGINAL STUDY DRAFT · HUMAN REVIEW PENDING</p><h3>'+h(u.title)+' · meaning and study</h3><h4>Passage meaning · summary, not word-for-word translation</h4><p>'+h(e.meaningEn)+'</p><p class="punjabi-text" lang="pa">'+h(e.meaningPa)+'</p><h4>Close sense</h4>'+paragraphs(e.directSense)+'<p class="punjabi-text" lang="pa">'+h(e.directSensePa)+'</p><h4>Place in Japji</h4>'+paragraphs(e.context)+'<h4>Words & grammar</h4><dl>'+e.vocabulary.map(v=>'<dt lang="pa">'+h(v.gurmukhi)+'</dt><dd>'+h(v.note)+'</dd>').join('')+'</dl><h4>Pronunciation support</h4>'+paragraphs(e.pronunciation)+'<p class="plain-note">These reading notes are not santhiya, a recording, or checked audio alignment.</p><h4>Interpretation & open questions</h4>'+paragraphs(e.interpretations)+'<section class="application"><h4>Practical reflection · application, not translation</h4>'+paragraphs(e.reflection)+'<p class="punjabi-text" lang="pa">'+h(e.reflectionPa)+'</p><h4>Teach it back</h4>'+paragraphs(e.teachBack)+'<p class="punjabi-text" lang="pa">'+h(e.teachBackPa)+'</p></section><details><summary>Sources, passage anchors & review</summary><p>'+h(e.passageIds.join(' · '))+'</p><p>Research started; comparative scholarship incomplete. Source links are not approval. No qualified human review is claimed.</p><div class="source-links">'+e.sources.map(x=>a(x.url,x.label||x.title||x.url)).join('')+'</div></details><button data-action="note" data-index="'+model.starts[units.indexOf(u)]+'">Keep a reflection</button></div>';
}

function status(text){$('status').textContent=text;}
function persist(now=false){
 const save=()=>{persistTimer=0;saveChain=saveChain.then(async()=>{
  if(storageDamaged){status('Saved learning needs recovery and has not been overwritten. Export a backup.');return;}
  const edits={notes:{...pendingNotes},bookmarks:{...pendingBookmarks},preferences:{...pendingPreferences}};
  try{const saved=await shared.save(state,edits);for(const [id,v] of Object.entries(edits.notes))if(pendingNotes[id]===v)delete pendingNotes[id];for(const [id,v] of Object.entries(edits.bookmarks))if(pendingBookmarks[id]===v)delete pendingBookmarks[id];for(const [id,v] of Object.entries(edits.preferences))if(pendingPreferences[id]===v)delete pendingPreferences[id];storageOK=true;refreshLearning(saved);if($('note-status')&&notePermit)$('note-status').textContent=Object.keys(pendingNotes).length?'Saving…':'Saved in this browser. Close this reflection to edit in another tab.';}
  catch(err){storageOK=false;status(err.message||'Browser storage unavailable. Export learning before closing.');if($('note-status'))$('note-status').textContent='Not saved. Export your learning before leaving.';}
 });return saveChain;};
 if(now){clearTimeout(persistTimer);return save();}if(!persistTimer)persistTimer=setTimeout(save,450);return saveChain;
}
function sources(ids){return '<div class="source-links">'+(ids||[]).map(id=>old.sources[id]).filter(Boolean).map(s=>a(s.url,s.title)).join('')+'</div>';}
function deepMarkup(e){return '<div class="deep-study"><p class="draft-label">EXPLANATION · EDUCATIONAL DRAFT</p><p class="pronunciation">'+h(e.pronunciation)+'</p><h3>'+h(e.heading)+'</h3><div class="vocabulary">'+(e.words||[]).map(w=>'<div><b lang="pa">'+h(w[0])+'</b>'+h(w[1])+'</div>').join('')+'</div><p>'+h(e.study)+'</p><p class="punjabi" lang="pa">'+h(e.studyPunjabi)+'</p>'+(e.interpretationNote?'<p class="interpretation">'+h(e.interpretationNote)+'</p>':'')+sources(e.sourceIds)+'</div>';}
function tokensMarkup(line){
 // Preserve every source character and token index; only keep a final danda with its preceding word.
 const words=line.parts.map((p,index)=>/^\s+$/u.test(p)?-1:index).filter(index=>index>=0);
 const last=words.at(-1),join=words.length>1&&/^[॥।੦-੯0-9]+$/u.test(line.parts[last]);
 const start=join?words.at(-2):-1;let token=0;
 return line.parts.map((part,index)=>(index===start?'<span class="tuk-ending">':'')+(/^\s+$/u.test(part)?h(part):'<span class="g-word" data-token="'+token+++'">'+h(part)+'</span>')+(join&&index===last?'</span>':'')).join('');
}
function lessonIntro(){const l=old.lesson;return '<div class="study-intro"><p class="draft-label">FULL LEARNING · DRAFT</p><h3>'+h(l.title)+'</h3><p>'+h(l.bridge)+'</p><p><strong>'+h(l.keyQuestion)+'</strong></p></div>';}
function lessonReflection(){const l=old.lesson;return '<div class="study-reflection"><h3>Bring the teaching into life</h3><p>'+h(l.application)+'</p><p class="punjabi-text" lang="pa">'+h(l.applicationPunjabi)+'</p><p><strong>Teach-back:</strong> '+h(l.teachBack)+'</p><div class="line-actions"><button data-action="related">Related teachings</button><button data-action="note" data-index="10">Keep a reflection</button></div><p class="draft-label">'+h(l.reviewNote)+'</p></div>';}
// Render every occurrence once. Mode changes only change visibility around it.
$('continuous-reader').innerHTML=units.map((u,ui)=>{
 const hasTeaching=u.id==='pauri02';
 const body=u.lines.map((l,li)=>{const i=model.starts[ui]+li,line=lines[i],e=explanations.get(l.id);
 return '<article class="scripture-line" id="line-'+i+'" data-index="'+i+'" data-occurrence="'+h(l.id)+'"><p class="tuk'+(ui===0?' mool-mantar':'')+'" lang="pa" data-text-sha256="'+h(l.sha256)+'">'+tokensMarkup(line)+'</p>'+(e?'<button type="button" class="simple-meaning" data-action="meaning" data-index="'+i+'"><span class="english">'+h(e.english)+'</span><span class="punjabi" lang="pa">'+h(e.punjabi)+'</span><span class="expand-hint">Draft meaning · tap to explore</span></button>'+(e.study?deepMarkup(e):''):'')+'</article>';}).join('');
 return '<section class="passage" id="section-'+h(u.id)+'" data-unit="'+ui+'" aria-labelledby="caption-'+h(u.id)+'"><div class="section-caption"><h2 id="caption-'+h(u.id)+'">'+h(u.title)+'</h2></div>'+(hasTeaching?lessonIntro():'')+body+unitLesson(u)+(hasTeaching?lessonReflection():'')+'</section>';
}).join('');
const rows=[...document.querySelectorAll('.scripture-line')],tuks=rows.map(r=>r.querySelector('.tuk')),wordNodes=tuks.map(t=>[...t.querySelectorAll('.g-word')]);
// Unmatched or oversized learning stays visible and exportable; normal reading can continue.
const recoveryNotice=document.createElement('aside');recoveryNotice.id='retained-learning';recoveryNotice.className='recovery-notice';recoveryNotice.hidden=true;recoveryNotice.setAttribute('aria-label','Saved learning recovery');
const recoveryMessage=document.createElement('p'),recoveryButton=document.createElement('button');recoveryMessage.setAttribute('role','status');recoveryMessage.setAttribute('aria-live','polite');recoveryButton.type='button';recoveryButton.textContent='View saved learning';recoveryButton.addEventListener('click',learning);
recoveryNotice.append(recoveryMessage,recoveryButton);$('continuous-reader').before(recoveryNotice);
function updateRecoveryNotice(){
 const kept=state.keptAside||{notes:[],bookmarks:[]},count=kept.notes.length+kept.bookmarks.length;
 recoveryNotice.hidden=!storageDamaged&&!count;
 const message=storageDamaged?'Saved learning needs recovery. Export the original backup.':count+' saved item'+(count===1?' was':'s were')+' kept aside. View or export them.';
 if(recoveryMessage.textContent!==message)recoveryMessage.textContent=message;
 updateBarHeight();
}
function retainedMarkup(){
 const kept=state.keptAside||{notes:[],bookmarks:[]};if(!kept.notes.length&&!kept.bookmarks.length)return '';
 const reasons={unknown_line:'A note attached to a line outside this edition.',long_reflection:'A note longer than the current editing limit. The full text is kept.',migration_collision:'A second note for the same reading place. Both notes are kept.'};
 return '<section id="retained-learning-items"><h3>Learning kept aside</h3><p>You can select or copy these notes. They are also included in your learning export.</p>'+kept.notes.map(item=>'<details><summary>Saved reflection · '+h(item.id)+'</summary><p>'+h(reasons[item.reason])+'</p><label>Complete retained reflection<textarea readonly rows="6">'+h(item.text)+'</textarea></label></details>').join('')+(kept.bookmarks.length?'<h4>Bookmarks from another edition</h4><ul>'+kept.bookmarks.map(id=>'<li>'+h(id)+'</li>').join('')+'</ul>':'')+'</section>';
}
updateRecoveryNotice();
// Only peripheral headings recede. The complete dock is always visible.
function setQuiet(on){
 if(quietMode===on)return;
 const point=anchor();quietMode=on;document.body.classList.toggle('quiet-reading',on);
 updateBarHeight();restoreAnchor(point);state.read=point;
}
function toggleQuiet(){setQuiet(!quietMode);status(quietMode?'Immersive reading. All reading controls remain in the bottom dock.':'Page heading shown.');}
function toggleSpacing(){const point=anchor();roomySpacing=!roomySpacing;document.body.classList.toggle('roomy-spacing',roomySpacing);restoreAnchor(point);state.read=point;}
function setVisualPace(value){
 if(!Number.isFinite(value))return;
 const pace=Math.max(50,Math.min(160,Math.round(value/5)*5)),previous=state.pace;
 state.pace=pace;if(deadline)deadline=performance.now()+Math.max(0,deadline-performance.now())*previous/pace;
 pendingPreferences.pace=pace;
 $('pace-number').textContent=String(pace);$('pace-value').textContent=String(pace);$('pace-slider').value=String(pace);
 const output=$('pace-settings-number');if(output)output.textContent=String(pace);
 $('pace-shortcut').setAttribute('aria-label','Visual pace '+pace+' tokens per minute. Adjust speed');
 persist();status('Visual scrolling pace '+pace+' illustrative tokens per minute.');
}
function openPaceTray(){
 if($('reader-dialog').open)closeDialog(()=>openPaceTray());
 else{$('pace-tray').hidden=false;$('pace-shortcut').setAttribute('aria-expanded','true');$('pace-slider').value=String(state.pace);$('pace-slider').focus({preventScroll:true});}
}
function closePaceTray(){
 $('pace-tray').hidden=true;$('pace-shortcut').setAttribute('aria-expanded','false');$('pace-shortcut').focus({preventScroll:true});
}
function readingTools(){
 const i=model.byId.get(state.read.id)??0,saved=state.bookmarks.includes(lines[i].id);
 openDialog('Reading controls','<p class="plain-note">'+h($('mode-description').textContent)+'</p><p class="plain-note">'+h($('dock-position').getAttribute('title'))+' · '+h($('guide-caption').textContent)+'</p><div class="menu-list"><button data-action="reader-home">Library home</button><button data-action="reader-pace">Visual reading pace · <strong>'+state.pace+'</strong></button><button data-action="reader-settings">Text, radiance &amp; visual pace</button><button data-action="reader-jump">Jump to a passage</button><button data-action="reader-save">'+(saved?'Remove saved reading line':'Save this reading line')+'</button><button data-action="note" data-index="'+i+'">Keep a reflection here</button><button data-action="reader-start">Start scrolling from here</button>'+(!following&&started?'<button data-action="reader-follow">Return to glow</button>':'')+'<button data-action="reader-quiet">'+(quietMode?'Show page heading':'Enter immersive reading')+'</button><button data-action="reader-spacing">'+(roomySpacing?'Use closer spacing':'Use spacious spacing')+'</button><button data-action="reader-explore">Explore · learning, raag &amp; gurdwaras</button></div><p class="plain-note">The dock always stays visible. Expand it by touch or keyboard for every option. Escape closes a panel. No audio is played or synchronized.</p>','READING OPTIONS');
}
function readingTop(){return 14+(recoveryNotice.hidden?0:recoveryNotice.getBoundingClientRect().height);}
function updateBarHeight(){document.documentElement.style.setProperty('--bar-height',readingTop()+'px');}
function anchor(){
 const top=readingTop();
 let lo=0,hi=rows.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].getBoundingClientRect().bottom<=top)lo=mid+1;else hi=mid;}
 return {id:lines[lo].id,offset:rows[lo].getBoundingClientRect().top-top};
}
function restoreAnchor(point){const idx=model.byId.get(point.id);if(idx===undefined)return;programmaticUntil=performance.now()+150;for(let pass=0;pass<2;pass++){const top=readingTop();const delta=rows[idx].getBoundingClientRect().top-top-point.offset;window.scrollTo({top:Math.max(0,scrollY+delta),behavior:'instant'});}}
function rememberVisible(){if(pageSuspended)return;state.read=anchor();updateDock();persist();}
function applyAppearance(){const theme=window.GLP_APPEARANCE.get();document.documentElement.dataset.theme=theme;const themeMeta=document.querySelector('meta[name="theme-color"]');if(themeMeta)themeMeta.content=theme==='amrit'?'#111929':'#faf6ec';document.documentElement.dataset.radiance=String(state.radiance);document.documentElement.style.setProperty('--gurmukhi-size',state.size+'px');}
window.addEventListener('glp:appearance',()=>{applyAppearance();const select=$('set-theme');if(select)select.value=window.GLP_APPEARANCE.get();});
function applyMode(){document.body.dataset.depth=state.mode;document.querySelectorAll('.modes [data-depth]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.depth===state.mode)));$('mode-description').textContent={read:'Gurmukhi only. One continuous reading.',understand:'Short meanings below the words. Tap for more.',study:'Full learning: words, meaning, context and reflection.'}[state.mode];$('coverage-note').hidden=state.mode==='read';updateBarHeight();}
function updateDock(){
 const readIndex=model.byId.get(state.read.id)??state.guide.index;const current=(playing&&following)?state.guide.index:readIndex;
 const location=lines[current].unitTitle+' · line '+(lines[current].lineIndex+1);
 $('dock-position').innerHTML='<span>'+h(lines[current].unitTitle)+'</span><small>Line '+(lines[current].lineIndex+1)+'</small>';
 $('dock-position').title=location;$('dock-position').setAttribute('aria-label',location+'. Jump to a passage');
 $('play').setAttribute('aria-pressed',String(playing));
 $('play').innerHTML='<span aria-hidden="true">'+(playing?'❚❚':finished?'↺':'▶')+'</span>';
 $('play').setAttribute('aria-label',(playing?'Pause':finished?'Replay':started?'Resume':'Play')+' silent visual guide');
 $('play').title=$('play').getAttribute('aria-label');
 $('pace-number').textContent=String(state.pace);$('pace-shortcut').setAttribute('aria-label','Visual pace '+state.pace+' tokens per minute. Adjust speed');
 $('guide-caption').textContent=finished?'Reading guide complete.':playing?(following?'Auto-scroll · visual pace, not audio-synced.':'Guide continues · scrolling held while you explore.'):'Silent visual guide · listen in your preferred app.';
}
function paint(){
 if(paintedIndex>=0&&paintedIndex!==state.guide.index){tuks[paintedIndex].removeAttribute('data-current');tuks[paintedIndex].removeAttribute('aria-current');}
 paintedTokens.forEach(n=>n.removeAttribute('data-active'));
 const i=state.guide.index;tuks[i].dataset.current='true';tuks[i].setAttribute('aria-current','location');paintedIndex=i;
 paintedTokens=state.emphasis==='line'?wordNodes[i]:[wordNodes[i][state.guide.token]];
 paintedTokens.forEach(n=>{if(n)n.dataset.active='true';});updateDock();
}
function focusGuide(force=false){
 if(!following||$('reader-dialog').open||(!playing&&!force))return;
 const rect=rows[state.guide.index].getBoundingClientRect(),top=readingTop();
 const bottom=$('play').closest('.reading-dock').getBoundingClientRect().top-16;
 const item=state.emphasis==='word'?wordNodes[state.guide.index][state.guide.token]:tuks[state.guide.index];const ir=item.getBoundingClientRect();
 if(force||ir.top<top||ir.bottom>bottom){const target=top+Math.max(5,(bottom-top)*.28);programmaticUntil=performance.now()+600;window.scrollTo({top:Math.max(0,scrollY+ir.top-target),behavior:reduced.matches?'instant':'smooth'});}
}
function detach(){if(playing||started){following=false;window.scrollTo({top:scrollY,behavior:'instant'});updateDock();}}
function pause(reason){playing=false;cancelAnimationFrame(raf);raf=0;deadline=0;updateDock();persist();if(reason)status(reason);}
function step(){const next=C.advance(state.guide,lines);state.guide={index:next.index,token:next.token};paint();persist();if(next.finished){finished=true;pause('Reading guide complete.');return false;}if(next.newLine)focusGuide();else if(following)focusGuide();return next.newLine?620:0;}
function frame(now){if(!playing)return;if(!deadline)deadline=now+60000/state.pace;if(now>=deadline){const delay=step();if(!playing)return;deadline=now+60000/state.pace+(delay||0);}raf=requestAnimationFrame(frame);}
function begin(){
 if(!state.persistentControls)setQuiet(true);
 if(finished){state.guide={index:0,token:0};finished=false;following=true;}
 else if(!started){const visible=anchor();state.guide={index:model.byId.get(visible.id)??0,token:0};following=true;}
 state.hasGuided=true;started=true;following=true;playing=true;deadline=0;paint();focusGuide(true);cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);persist();status('Silent reading guide started.');
}
function togglePlay(){playing?pause('Reading guide paused.'):begin();}
function startHere(index){state.guide={index,token:0};following=true;finished=false;started=true;begin();}
function goTo(index){detach();const point={id:lines[index].id,offset:0};state.read=point;restoreAnchor(point);updateDock();persist();}
function changeMode(mode,preferredAnchor){if(!['read','understand','study'].includes(mode))return;const point=preferredAnchor||anchor();if(mode==='study'&&playing)pause('Study mode: the visual guide is paused. External audio is unchanged.');state.mode=mode;pendingPreferences.mode=mode;applyMode();restoreAnchor(point);state.read=point;updateDock();persist();}
function openDialog(title,body,kicker='EXPLORE'){
 releaseNote();const d=$('reader-dialog');if(!d.open){modalReturn=anchor();dialogFocus=document.activeElement;detach();}
 $('dialog-title').textContent=title;$('dialog-kicker').textContent=kicker;$('dialog-body').innerHTML=body;
 if(!d.open)d.showModal();else d.scrollTop=0;$('tools-open').setAttribute('aria-expanded','true');
}
function closeDialog(after){afterModalClose=typeof after==='function'?after:null;if($('reader-dialog').open)$('reader-dialog').close();else{const done=afterModalClose;afterModalClose=null;if(done)done();}}
$('reader-dialog').addEventListener('close',()=>{$('tools-open').setAttribute('aria-expanded','false');releaseNote();if(modalReturn){restoreAnchor(modalReturn);state.read=modalReturn;}if(dialogFocus?.isConnected)dialogFocus.focus({preventScroll:true});modalReturn=null;dialogFocus=null;rememberVisible();const done=afterModalClose;afterModalClose=null;if(done)done();});
$('dialog-close').addEventListener('click',closeDialog);
function showMeaning(index){const line=lines[index],e=explanations.get(line.id);if(!e)return;
 openDialog(line.unitTitle+' · line '+(line.lineIndex+1),'<p class="excerpt" lang="pa">'+h(line.text)+'</p><div class="simple-dialog"><p>'+h(e.english)+'</p><p class="punjabi-text" lang="pa">'+h(e.punjabi)+'</p></div>'+(e.study?deepMarkup(e):'')+'<p class="plain-note">The following Study draft covers the whole enclosing passage.</p>'+unitLesson(units[line.unitIndex])+'<div class="line-actions"><button data-action="study-at" data-index="'+index+'" class="primary">Open full learning here</button><button data-action="pause" type="button">Pause visual guide</button><button data-action="note" data-index="'+index+'">Reflection</button></div><p class="plain-note">The guide may continue while this explanation is open, but it will not move your reading. Close this panel to return to the same place.</p>','MEANING → DEEPER UNDERSTANDING');
}
function settings(){openDialog('Reading settings','<label class="setting-row">Keep page controls visible<input id="set-persistent" type="checkbox" '+(state.persistentControls?'checked':'')+'></label><p class="plain-note">Keeps the page heading and Explore button available during guided reading. The bottom dock is always visible in either setting.</p><label class="setting-row">Appearance<select id="set-theme"><option value="day">Day</option><option value="amrit">Amrit Vela</option></select></label><label class="setting-row">Text size<input id="set-size" type="range" min="24" max="48" step="2" value="'+state.size+'"></label><label class="setting-row">Letter radiance<input id="set-radiance" type="checkbox" '+(state.radiance?'checked':'')+'></label><label class="setting-row">Visual pace <output id="pace-settings-number">'+state.pace+'</output><input id="set-pace" type="range" min="50" max="160" step="5" value="'+state.pace+'"></label><label class="setting-row">Emphasis<select id="set-emphasis"><option value="word">Current word</option><option value="line">Current line</option></select></label><p class="plain-note">Play scroll advances the text at your chosen visual pace. It does not play sound or listen to another app, so adjust it yourself alongside your recording. The visual guide pauses when this page is hidden.</p><p class="plain-note">Reduced motion on your device removes animated scrolling and glow effects.</p>','READING · NOT AUDIO');$('set-theme').value=window.GLP_APPEARANCE.get();$('set-pace').value=state.pace;$('set-emphasis').value=state.emphasis;}
function jumps(){openDialog('Jump within Japji Sahib','<p class="plain-note">These are bookmarks within one continuous page. Jumping never removes the surrounding Gurbani or resets a running guide.</p><div class="menu-list">'+units.map((u,i)=>'<button data-action="jump" data-index="'+model.starts[i]+'">'+h(u.title)+'<small>Ang '+h(u.angs.join('–'))+'</small></button>').join('')+'</div>','CONTENTS');}
function explore(){openDialog('Explore without losing your place','<div class="menu-list"><button data-action="related">Related teachings<small>Three contextual connections from the Pauri 2 lesson</small></button><button data-action="raag">Raag &amp; meaning<small>Musical context, separate from your reading depth</small></button><button data-action="gurdwaras">Gurdwaras<small>Quiet entrances to external broadcasts</small></button><button data-action="learning">Saved places &amp; reflections<small>Stored in this browser, exportable</small></button><button data-action="install">iPhone &amp; offline help<small>Install, transfer learning and check updates</small></button><button data-action="coverage">Sources &amp; coverage<small>What is written, and what still needs review</small></button></div>');}
function related(){openDialog('Related teachings','<p class="plain-note">These three links extend the Pauri 2 lesson. They are selected, source-checked drafts—not an exhaustive topic search or reviewed scholarship.</p>'+old.related.map((r,i)=>'<section class="connection-card"><p class="draft-label">'+h(r.author)+' · Ang '+r.ang+'</p><h3>'+h(r.title)+'</h3><p class="context-gurmukhi" lang="pa">'+h(r.excerpt)+'</p><p>'+h(r.english)+'</p><p class="punjabi-text" lang="pa">'+h(r.punjabi)+'</p><p><strong>Why connected:</strong> '+h(r.why)+'</p><button data-action="context" data-index="'+i+'">Read the complete context</button></section>').join(''),'CONNECTED TEACHING');}
function context(i){const r=old.related[i];if(!r)return;openDialog(r.title,'<p>'+h(r.author)+' · Ang '+r.ang+'</p>'+r.context.map(t=>'<p class="context-gurmukhi" lang="pa">'+h(t)+'</p>').join('')+'<p>'+h(r.adds)+'</p>'+sources(r.sourceIds)+'<button data-action="related">Back to related teachings</button>','ENCLOSING PASSAGE · DRAFT EXPLANATION');}
function raag(){const x=old.raagExample;openDialog('Raag & meaning','<h3>Japji Sahib</h3><p>No particular raag heading is assigned to Japji Sahib. A melody used by a performer is not a scriptural raag assignment.</p>'+sources(old.scripture.raag.sourceIds)+'<h3>'+h(x.title)+' · '+h(x.name)+'</h3><p class="context-gurmukhi" lang="pa">'+h(x.heading)+'</p><p>Ang '+x.ang+' · '+h(x.scope)+'</p>'+sources(x.sourceIds)+'<p class="plain-note">Musical lessons and performance verification are separate work. No recording or musical classification is inferred here.</p>','MUSICAL CONTEXT');}
function gurdwaras(){const p=window.GURDWARA_DIRECTORY?.places||[];openDialog('Visit a gurdwara broadcast','<p class="plain-note">Choose a place, then deliberately open its broadcaster. Nothing plays automatically. Stream availability is not checked here.</p><div class="menu-list">'+p.map((x,i)=>'<button data-action="place" data-index="'+i+'">'+h(x.name)+'<small>'+h(x.location)+'</small></button>').join('')+'</div>','A QUIET ARRIVAL');}
function place(i){const p=window.GURDWARA_DIRECTORY?.places?.[i];if(!p)return;let time='';try{time=new Intl.DateTimeFormat('en',{timeStyle:'short',timeZone:p.timeZone}).format(new Date());}catch(_){}
 openDialog(p.name,'<p class="eyebrow">'+h(p.location)+'</p>'+(p.namePunjabi?'<p class="context-gurmukhi" lang="pa">'+h(p.namePunjabi)+'</p>':'')+'<p>'+h(p.description)+'</p><p class="plain-note">Local time when opened: '+h(time)+'. This is not a programme schedule. Live availability is unverified.</p><div class="source-links">'+p.links.map(l=>a(l.url,l.label)+'<p class="plain-note">'+h(l.authority)+'</p>').join('')+'</div><p class="plain-note">Opening a link leaves for the broadcaster. Your reading position is retained here.</p><button data-action="gurdwaras">Choose another gurdwara</button>','ARRIVE · CHOOSE · LISTEN');}
function coverage(){openDialog('Sources & actual coverage','<p><strong>Read:</strong> all 385 frozen Gurmukhi occurrences, 38 Pauris, opening and closing passages, Angs 1–8, in one persistent reading document.</p><p><strong>Understand:</strong> concise original English/Punjabi meaning drafts under every occurrence, including the composition and Salok headings. Pauri 2 retains its six earlier meanings.</p><p><strong>Study:</strong> 42 passage lessons, including short heading lessons, with bilingual summaries, Punjabi close-sense paragraphs, vocabulary, context, interpretive questions and bilingual reflection/teach-back. Vocabulary and comparative notes are mainly English. Comprehensive scholarly commentary is not complete.</p><p><strong>Review:</strong> AI-assisted original drafts; research started. Qualified human Gurmukhi collation, Punjabi/Gurbani review and music review remain pending. Digital collation found 384 matches after HTML spacing normalization and one corrupted comparison line; the frozen scripture was not altered.</p><p>No prescribed raag is assigned to Japji. The guide is silent and synthetic; it is not recitation or audio synchronization.</p><p>Learning stays in this browser profile. It is not shared online; people using this browser can see it. Export learning for backup and before changing addresses or moving to Home Screen.</p>'+a('https://github.com/opengranth/open-granth','Frozen source provenance')+sources(['D1','RI'])+'<p>0.9-japji-v1-r6 · public family preview. No login, analytics or shared learning database. Anyone with the link can read the app; noindex is not access control.</p>','SOURCE TEXT · DRAFT TEACHING');}
function installHelp(){openDialog('iPhone & offline help','<ol><li>Open this page in Safari, then Share → Add to Home Screen. Keep “Open as Web App” enabled if offered.</li><li>Export learning from Explore → Saved learning before changing addresses or switching between Safari and Home Screen. Import the file in the destination if notes are absent.</li><li>Keep this page open for the first offline-shell installation. Device storage can be cleared; exported files are the durable backup.</li><li>Switching away pauses the silent guide. Tap Resume when you return.</li></ol><p>Physical iPhone/Safari, VoiceOver and Home Screen verification remain pending; desktop checks do not establish those results.</p><p id="offline-status"></p><button id="check-update" type="button">Check for a reader update</button><button id="apply-update" type="button" hidden>Load update · reading will pause</button>','INSTALL · BACKUP · UPDATE');}
async function note(index){
 const l=lines[index];openDialog('Your reflection','<p class="excerpt" lang="pa">'+h(l.text)+'</p><label for="reflection">'+h(l.unitTitle)+' · line '+(l.lineIndex+1)+'</label><textarea class="learning-field" id="reflection" maxlength="12000" data-line-id="'+h(l.id)+'" disabled>'+h(state.notes[l.id]||'')+'</textarea><p id="note-status" class="plain-note" role="status">Opening saved reflection…</p><button data-action="note" data-index="'+index+'" id="retry-note" hidden>Try editing again</button><button data-action="export">Export learning</button>','PERSONAL NOTES');
 const generation=noteGeneration;await saveChain;
 try{const permit=notePermit||await shared.lease();if(generation!==noteGeneration||!$('reader-dialog').open){if(permit.available)permit.release();return;}
  if(!permit.available){$('note-status').textContent=permit.reason;$('retry-note').hidden=false;return;}
  notePermit=permit;const saved=shared.read();refreshLearning(saved);$('reflection').value=state.notes[l.id]||'';$('reflection').disabled=false;$('note-status').textContent='Only this tab can edit reflections until you close this panel. Changes save in this browser.';
 }catch(err){releaseNote();if($('note-status'))$('note-status').textContent=err.message;}
}
function learning(){const saved=[...new Set([...state.bookmarks,...Object.keys(state.notes).filter(id=>model.byId.has(id)&&state.notes[id])])].sort((a,b)=>model.byId.get(a)-model.byId.get(b));openDialog('Saved learning','<p class="plain-note">Saved in this browser. One tab at a time can edit reflections; other tabs may keep reading. Close old reader tabs after updating. Separate devices do not synchronize automatically. Other people using this browser profile can see its notes. Export before changing address or Home Screen context.</p><div class="menu-list">'+saved.map(id=>{const i=model.byId.get(id),l=lines[i];return '<button data-action="jump" data-index="'+i+'">'+h(l.unitTitle)+' · line '+(l.lineIndex+1)+'<small lang="pa">'+h(l.text)+'</small><small>'+ (state.bookmarks.includes(id)?'Saved line':'')+(state.bookmarks.includes(id)&&state.notes[id]?' · ':'')+(state.notes[id]?'Reflection':'')+'</small></button>';}).join('')+(saved.length?'':'<p>No saved lines or reflections yet.</p>')+'</div>'+retainedMarkup()+'<div class="line-actions"><button data-action="note" data-index="'+(model.byId.get(state.read.id)||0)+'">Write a reflection here</button><button data-action="export">Export learning</button></div><label class="file-import">Import or merge Japji learning, including earlier Japji notebooks<input type="file" id="import-file" accept="application/json,.json"></label><div id="import-preview"></div><p class="plain-note">Your previous Pauri 2 notebook has not been changed. It is still available in the original detailed lesson.</p><a href="pauri-2-lesson.html">Original Pauri 2 notebook ↗</a>','BOOKMARKS · NOTES · BACKUP');}
async function exportLearning(){
 // Damaged records must be exported raw, synchronously in the click handler.
 if(storageDamaged){exportOriginalLearning();return;}
 await persist(true);
 let exported;
 try{exported=L.exportAll(localStorage);}catch{exported=JSON.stringify({format:'glp-family-learning',version:1,projectId:'GLP-001',records:{[KEY]:JSON.stringify(state)}});}
 if(!storageOK&&!storageDamaged){const bundle=JSON.parse(exported);bundle.records[KEY]=JSON.stringify(state);exported=JSON.stringify(bundle,null,2);}
 try{downloadLearning(exported);status('Learning export prepared.');}catch(_){status('Could not prepare a backup. Keep this reader open and do not clear site data.');}
}
async function action(kind,index){switch(kind){case'reader-home':closeDialog(()=>{persist(true).then(()=>{location.href='index.html';});});break;case'reader-pace':closeDialog(openPaceTray);break;case'reader-settings':settings();break;case'reader-jump':jumps();break;case'reader-save':closeDialog(savePlace);break;case'reader-start':closeDialog(()=>startHere(model.byId.get(anchor().id)??0));break;case'reader-follow':closeDialog(returnToGuide);break;case'reader-quiet':closeDialog(toggleQuiet);break;case'reader-spacing':closeDialog(toggleSpacing);break;case'reader-explore':explore();break;case'meaning':showMeaning(index);break;case'study-at':closeDialog(()=>{changeMode('study',{id:lines[index].id,offset:0});goTo(index);});break;case'pause':pause('Visual guide paused. External audio is unchanged.');break;case'note':note(index);break;case'jump':closeDialog(()=>goTo(index));break;case'related':related();break;case'context':context(index);break;case'raag':raag();break;case'gurdwaras':gurdwaras();break;case'place':place(index);break;case'coverage':coverage();break;case'learning':learning();break;case'export':exportLearning();break;case'install':installHelp();break;case'cancel-import':importCandidate=null;$('import-preview').textContent='Import cancelled. Nothing changed.';break;case'apply-import':if(importCandidate){pause();try{await persist(true);await shared.importWith(()=>L.importAll(localStorage,importCandidate));const incoming=JSON.parse(protectedStorage.getItem(KEY)||'null');importCandidate=null;closeDialog(()=>{state=C.normalise(incoming,model,units);storageOK=true;storageDamaged=false;started=state.hasGuided;finished=false;applyAppearance();applyMode();restoreAnchor(state.read);paint();persist(true);status('Learning merged. Existing reflections were preserved.');});}catch(err){$('import-preview').textContent=err.message;}}break;}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const idx=Number(b.dataset.index);action(b.dataset.action,Number.isInteger(idx)?idx:0);});
document.querySelectorAll('.modes [data-depth]').forEach(b=>b.addEventListener('click',()=>changeMode(b.dataset.depth)));
$('tools-open').addEventListener('click',readingTools);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&quietMode&&!$('reader-dialog').open){setQuiet(false);$('tools-open').focus({preventScroll:true});}});
$('pace-shortcut').addEventListener('click',()=>{$('pace-tray').hidden?openPaceTray():closePaceTray();});
 $('pace-close').addEventListener('click',closePaceTray);
 $('pace-less').addEventListener('click',()=>setVisualPace(state.pace-5));
 $('pace-more').addEventListener('click',()=>setVisualPace(state.pace+5));
 $('pace-slider').addEventListener('input',e=>setVisualPace(Number(e.target.value)));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('pace-tray').hidden){e.stopPropagation();closePaceTray();}});
 $('play').addEventListener('click',togglePlay);
function returnToGuide(){following=true;paint();focusGuide(true);}
function savePlace(){const id=anchor().id;state.read=anchor();state.bookmarks=state.bookmarks.includes(id)?state.bookmarks.filter(x=>x!==id):[...state.bookmarks,id];pendingBookmarks[id]=state.bookmarks.includes(id);updateDock();persist(true);status(state.bookmarks.includes(id)?'Reading line saved.':'Saved reading line removed.');}
$('dock-position').addEventListener('click',jumps);$('explore').addEventListener('click',explore);$('coverage-open').addEventListener('click',coverage);$('back-start').addEventListener('click',()=>goTo(0));
$('dialog-body').addEventListener('input',e=>{if(e.target.id==='reflection'){const id=e.target.dataset.lineId;if(notePermit&&model.byId.has(id)){state.notes[id]=e.target.value.slice(0,12000);pendingNotes[id]=state.notes[id];$('note-status').textContent='Saving…';persist(true);}}if(e.target.id==='set-pace'){setVisualPace(Number(e.target.value));}if(e.target.id==='set-size'){state.size=Math.max(24,Math.min(48,Number(e.target.value)));pendingPreferences.size=state.size;applyAppearance();persist();}});
$('dialog-body').addEventListener('change',async e=>{
 const id=e.target.id;if(id==='set-persistent'){state.persistentControls=e.target.checked;pendingPreferences.persistentControls=state.persistentControls;if(state.persistentControls)setQuiet(false);}
 if(id==='set-theme'){window.GLP_APPEARANCE.set(e.target.value);applyAppearance();return;}
 if(id==='set-radiance'){state.radiance=e.target.checked;applyAppearance();}
 if(id==='set-pace'){setVisualPace(Number(e.target.value));}
 if(id==='set-emphasis'){state.emphasis=e.target.value;paint();}const preference={"set-theme":'theme',"set-radiance":'radiance',"set-pace":'pace',"set-emphasis":'emphasis'}[id];if(preference)pendingPreferences[preference]=state[preference];persist();
 if(id==='import-file'){try{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>2500000)throw Error('Learning file is too large.');importCandidate=L.parse(await f.text());$('import-preview').innerHTML='<p>Merge this learning backup? Existing bookmarks are kept and conflicting reflections are retained together.</p><button data-action="apply-import">Merge learning</button><button data-action="cancel-import">Cancel</button>';}catch(err){importCandidate=null;$('import-preview').textContent=err.message;}}
});
window.addEventListener('wheel',()=>{detach();},{passive:true});
let touchY=null;document.addEventListener('touchstart',e=>{touchY=e.touches[0]?.clientY??null;},{passive:true});document.addEventListener('touchmove',e=>{if(!$('reader-dialog').open&&touchY!==null&&Math.abs((e.touches[0]?.clientY??touchY)-touchY)>5)detach();},{passive:true});
document.addEventListener('keydown',e=>{if(!$('reader-dialog').open&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')&&['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(e.key))detach();});
window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);if(pageSuspended)return;scrollTimer=setTimeout(()=>{if(!pageSuspended&&!$('reader-dialog').open){if(!state.persistentControls&&!quietMode&&scrollY>320&&!document.querySelector('.page-header').contains(document.activeElement))setQuiet(true);rememberVisible();}},120);},{passive:true});
// A fixed dock must never cover a keyboard-focused meaning or Study action.
document.addEventListener('focusin',e=>{
 const target=e.target;if(!target.closest('main')||target.closest('#retained-learning')||!target.matches('button,a,input,select,textarea,summary'))return;
 const rect=target.getBoundingClientRect(),top=readingTop(),bottom=document.querySelector('.reading-dock').getBoundingClientRect().top-12;
 const delta=rect.height>bottom-top||rect.top<top?rect.top-top:rect.bottom>bottom?rect.bottom-bottom:0;
 if(delta){detach();programmaticUntil=performance.now()+150;window.scrollTo({top:Math.max(0,scrollY+delta),behavior:'instant'});}
});
window.addEventListener('resize',()=>{updateBarHeight();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause('Visual guide paused while the reading page is hidden.');});
// A cached document does not rerun initial rendering. Safari returns it at the
// top while manual restoration is selected, so restore the occurrence on return.
// Do not let transient history scroll events overwrite that saved occurrence.
window.addEventListener('pagehide',()=>{
 clearTimeout(scrollTimer);cancelAnimationFrame(returnFrame);returnFrame=0;
 if(!pageSuspended&&!$('reader-dialog').open)state.read=anchor();
 pageSuspended=true;pause();persist(true);cancelAnimationFrame(raf);
});
window.addEventListener('pageshow',()=>{
 pause();if(!pageSuspended)return;
 const point={...state.read};restoreAnchor(point);
 returnFrame=requestAnimationFrame(()=>{
  restoreAnchor(point);state.read=point;pageSuspended=false;returnFrame=0;updateDock();
 });
});
window.addEventListener('storage',e=>{if(e.key!==KEY&&e.key!==L.RETAINED)return;try{refreshLearning(shared.read());}catch(err){storageOK=false;storageDamaged=true;updateRecoveryNotice();status(err.message);}});
window.addEventListener('beforeunload',e=>{if(Object.keys(pendingNotes).length){e.preventDefault();e.returnValue='';}});
window.GLP_BEFORE_UPDATE=async()=>{pause();await persist(true);return storageOK&&!storageDamaged;};
// A library Saved link opens the native list only after source verification.
// Preserve the reader's stored occurrence instead of choosing a new visible line.
const learningEntry=new URL(location.href).searchParams.getAll('learning');
const openSavedEntry=learningEntry.length===1&&learningEntry[0]==='saved';
applyAppearance();applyMode();paint();if(raw)restoreAnchor(state.read);
if(openSavedEntry){updateDock();if(!storageDamaged){const point={...state.read};learning();modalReturn=point;}}
else rememberVisible();
window.GLP_CONTINUOUS_DEBUG=Object.freeze({version:'0.9-japji-v1-r7',lineCount:lines.length,units:units.length,explanationCount:explanations.size,getState:()=>JSON.parse(JSON.stringify(state)),isPlaying:()=>playing,isFollowing:()=>following});
})();
