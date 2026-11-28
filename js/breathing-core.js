/* Timing and instruction mechanics. Editable practice content lives in the validated catalogue. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./breathing-practices.js'));else root.GLP_BREATHING=factory(root.GLP_BREATHING_PRACTICES);})(typeof globalThis!=='undefined'?globalThis:this,function(data){
 'use strict';
 if(!data||data.schema!=='glp.breathing-catalogue.v1')return null;
 const records=new Map(data.practices.map(record=>[record.id,record]));
 const practiceIds=Object.freeze([...records.keys()]);
 // A manual-first practice can offer explicitly selected timed variants too.
 const ids=Object.freeze(data.practices.filter(record=>record.paces.length>0).map(record=>record.id));
 const paces=Object.freeze(['standard','shorter']);
 const catalogue=new Map();
 for(const id of ids){
  const record=records.get(id);
  for(const pace of record.paces){
   const phases=Object.freeze(record.phases.map((phase,index)=>Object.freeze({
    kind:phase.kind,durationMs:pace.durationsMs[index],label:phase.label.en,
    labels:phase.label,shortLabels:phase.shortLabel,details:phase.detail
   })));
   catalogue.set(id+':'+pace.id,Object.freeze({
    kind:'physiology-tool',practice:'paced-breathing',id,name:record.name.en,names:record.name,pace:pace.id,mode:'paced',
    adapted:pace.evidenceRelationship!=='studied-pattern',hasHolds:phases.some(phase=>phase.kind.startsWith('hold')),
    sourceIds:record.sourceIds,sourceId:pace.sourceId,evidenceRelationship:pace.evidenceRelationship,
    cycleMs:phases.reduce((total,phase)=>total+phase.durationMs,0),phases
   }));
  }
 }
 const allowed=new Set(catalogue.values());
 const allowedRecords=new Set(records.values());

 function getPractice(id='even'){
  if(typeof id!=='string'||!records.has(id))throw new RangeError('Choose an available breathing practice.');
  return records.get(id);
 }

 function getPattern(id='even',pace='standard'){
  if(typeof id!=='string'||typeof pace!=='string'||!ids.includes(id)||!paces.includes(pace))
   throw new RangeError('Choose an available breathing pattern and pace.');
  return catalogue.get(id+':'+pace);
 }

 const spec=getPattern();

 function frame(elapsedMs,pattern=spec){
  if(!allowed.has(pattern))throw new RangeError('Use a breathing pattern returned by getPattern.');
  const elapsed=Number.isFinite(elapsedMs)&&elapsedMs>=0?elapsedMs:0;
  const cycle=elapsed%pattern.cycleMs;
  let phaseIndex=0,phaseStart=0;
  while(phaseIndex<pattern.phases.length-1&&cycle>=phaseStart+pattern.phases[phaseIndex].durationMs){
   phaseStart+=pattern.phases[phaseIndex].durationMs;
   phaseIndex++;
  }
  const phase=pattern.phases[phaseIndex];
  const phaseElapsed=cycle-phaseStart;
  const phaseProgress=phaseElapsed/phase.durationMs;
  const eased=(1-Math.cos(Math.PI*phaseProgress))/2;
  // A two-part inhalation expands twice, without a pause or an abrupt size reset.
  // These sizes are visual emphasis, not measurements or targets for lung volume.
  const firstInhaleEnd=pattern.phases[phaseIndex+1]?.kind==='top-up'?.90:1;
  const scale=phase.kind==='in'?.66+(firstInhaleEnd-.66)*eased:
   phase.kind==='top-up'?.90+.10*eased:
   phase.kind==='out'?.66+.34*(1-eased):phase.kind==='hold-in'?1:.66;
  const remainingMs=phase.durationMs-phaseElapsed;
  const value={phase:phase.kind,label:phase.label,labels:phase.labels,details:phase.details,scale,phaseIndex,phaseProgress,
   remainingMs,remainingSeconds:Math.ceil(remainingMs/1000),cycleProgress:cycle/pattern.cycleMs};
  if(pattern.hasHolds){
   // Clockwise from the top-left corner: in, hold after in, out, hold after out.
   value.boxX=phaseIndex===0?phaseProgress:phaseIndex===1?1:phaseIndex===2?1-phaseProgress:0;
   value.boxY=phaseIndex===0?0:phaseIndex===1?phaseProgress:phaseIndex===2?1:1-phaseProgress;
  }
  return Object.freeze(value);
 }

 function manualFrame(index=0,practice=getPractice('cyclic-sigh')){
  if(!allowedRecords.has(practice)||practice.mode!=='manual'||!Number.isSafeInteger(index)||index<0||index>=practice.phases.length)
   throw new RangeError('Choose an available manual instruction.');
  const phase=practice.phases[index];
  return Object.freeze({mode:'manual',phase:'instruction',instructionId:phase.kind,phaseIndex:index,
   label:phase.label.en,labels:phase.label,detail:phase.detail.en,details:phase.detail,
   scale:.84,remainingMs:null,remainingSeconds:null});
 }

 return Object.freeze({ids,paces,spec,getPattern,frame,practiceIds,getPractice,manualFrame,languages:data.languages,ui:data.ui});
});
