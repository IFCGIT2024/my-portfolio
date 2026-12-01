(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.CSCI2122Final=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const KINDS=["recall","list","application"];
function validate(manifest,sets){
 if(!manifest||!Array.isArray(manifest.lectures)||!Array.isArray(sets)||sets.length!==manifest.lectures.length)throw Error("Lecture bank manifest mismatch.");
 const ids=new Set(),stems=new Set(),all=[];
 for(let i=0;i<sets.length;i++){
  const meta=manifest.lectures[i],set=sets[i];
  if(set.lecture!==meta.lecture||!Array.isArray(set.questions)||set.questions.length!==meta.count)throw Error("Question count mismatch for lecture "+meta.lecture);
  for(const q of set.questions){
   if(!q.id||ids.has(q.id)||!q.question||stems.has(q.question)||q.lecture!==meta.lecture||!q.section||!KINDS.includes(q.kind)||!Array.isArray(q.options)||q.options.length!==4||q.options.some(x=>typeof x!=="string"||!x.trim())||new Set(q.options).size!==4||!Number.isInteger(q.correct)||q.correct<0||q.correct>3||!q.explanation||!q.source)throw Error("Invalid or duplicate question: "+q.id);
   ids.add(q.id);stems.add(q.question);all.push(q);
  }
 }
 if(all.length!==manifest.expectedCount)throw Error("Expected "+manifest.expectedCount+" questions, got "+all.length);
 return all;
}
function eligible(questions,filters,progress){
 return questions.filter(q=>filters.lectures.includes(q.lecture)&&(!filters.topic||q.section===filters.topic)&&(filters.kind==="all"||q.kind===filters.kind)&&(filters.pool==="all"||(filters.pool==="new"&&!progress[q.id])||(filters.pool==="missed"&&progress[q.id]&&progress[q.id].lastCorrect===false)));
}
function shuffle(items,random=Math.random){const copy=items.slice();for(let i=copy.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]]}return copy}
function optionOrder(id,seed,randomize){const order=[0,1,2,3];if(!randomize)return order;let h=seed>>>0;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return shuffle(order,()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return (h>>>0)/4294967296})}
function sessionValid(session,map){
 if(!session||!Array.isArray(session.ids)||!session.ids.length||new Set(session.ids).size!==session.ids.length||!Number.isInteger(session.index)||session.index<0||session.index>=session.ids.length||!session.responses||Array.isArray(session.responses)||typeof session.responses!=="object"||!Number.isInteger(session.seed)||typeof session.shuffle!=="boolean"||session.ids.some(id=>!map.has(id)))return false;
 return Object.entries(session.responses).every(([id,v])=>session.ids.includes(id)&&Number.isInteger(v)&&v>=0&&v<4);
}
function restoreSession(session,map){
 if(sessionValid(session,map))return session;
 if(!session||!Array.isArray(session.ids)||!session.ids.every(id=>typeof id==="string"))return null;
 // Validate the saved quiz before removing questions retired from the current bank.
 const previousMap=new Set(session.ids);
 if(!sessionValid(session,previousMap))return null;
 const ids=session.ids.filter(id=>map.has(id));
 if(!ids.length)return null;
 const nextId=session.ids.slice(session.index).find(id=>map.has(id));
 const index=nextId===undefined?ids.length-1:ids.indexOf(nextId);
 const responses=Object.fromEntries(Object.entries(session.responses).filter(([id])=>map.has(id)));
 return {...session,ids,index,responses};
}
function summarize(session,map){let correct=0,answered=0;const wrong=[],unanswered=[],topics={};
 for(const id of session.ids){const q=map.get(id),key=q.source.split(", source PDF p. ")[0]+" · "+q.section,s=topics[key]??(topics[key]={total:0,answered:0,correct:0});s.total++;const a=session.responses[id];if(!Number.isInteger(a)){unanswered.push(id);continue}s.answered++;answered++;if(a===q.correct){s.correct++;correct++}else wrong.push(id)}
 return {correct,answered,total:session.ids.length,wrong,unanswered,topics};
}
function record(progress,id,correct){const prior=progress[id]||{attempts:0,correctAttempts:0};return {...progress,[id]:{attempts:prior.attempts+1,correctAttempts:prior.correctAttempts+(correct?1:0),lastCorrect:correct}}}
return {validate,eligible,shuffle,optionOrder,sessionValid,restoreSession,summarize,record};
});