"use strict";
// Helper for regenerating question-bank records from authored rows.
const meta=[
 [1,"Lecture 3 · Pointers and strings",19,20,22,["address","aliases","arrays","strings","line-buffer","rmdup"]],
 [2,"Lecture 4 · Pointers and bit operations",17,23,25,["address","arrays","shift","mask","modify"]],
 [3,"Lecture 5 · Integer manipulation",31,26,29,["bits","signed","convert","promotions","unsigned-loop","cursor","pack"]],
 [4,"Lecture 6 · Bit manipulation",19,30,32,["mask","modify","bit-order","cursor","length-field"]],
 [5,"Lecture 7 · Program organization",21,33,35,["build","interface","handle","make"]],
 [6,"Lecture 7 handout · Makefiles",3,36,36,["build","make"]],
 [7,"Lecture 7 handout · Information hiding",1,37,37,["interface","handle"]],
 [8,"Lecture 8 · Memory management",15,38,39,["struct","lifetime","allocate","closest"]],
 [9,"Lecture 10 · Linked lists",17,40,42,["list","insert","unlink","ownership","list-rmdup"]],
 [10,"Assembly I · Registers and addressing",36,43,47,["operands","lea"]],
 [11,"Assembly II · Control flow",21,48,50,["flags","loop-recall"]],
 [12,"Assembly II supplement · Loops",8,51,52,["loop-recall"]],
 [13,"Lecture 12 · Procedures",23,53,55,["call","frames"]],
 [14,"Lecture 13 · Machine data and arrays",20,56,58,["arrays","bounds","parameter-size","rows","row-pointers"]],
 [15,"Lecture 14 · Machine data and structs",25,59,62,["struct","padding","offset-list"]],
 [16,"Handout · Inline assembly",8,63,64,["inline","counter"]],
 [17,"Lecture 15 · Memory and locality",30,65,68,["hierarchy","locality","misses","amat","cpi"]],
 [18,"Lecture 15 handout · Locality exercise",1,69,69,["locality"]],
 [19,"Lecture 16 · Cache organization",20,70,72,["geometry","decode","direct","ways","misses","writes","locality"]]
];
function makeBank(unit,raw,extend){
 const m=meta.find(x=>x[0]===unit);if(!m)throw Error("Unknown unit "+unit);
 const questions=[];let section="";
 function add(p,kind,q,correct,d1,d2,d3,explanation){
  if(!section||!q||!explanation||![correct,d1,d2,d3].every(x=>typeof x==="string"&&x.trim())||new Set([correct,d1,d2,d3]).size!==4)throw Error("Invalid "+unit+" p"+p+" "+q+" "+[correct,d1,d2,d3]);
  const id="U"+String(unit).padStart(2,"0")+"-"+String(questions.length+1).padStart(3,"0");
  const opts=[correct,d1,d2,d3];let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  for(let i=3;i>0;i--){h=(Math.imul(h,1664525)+1013904223)>>>0;const j=h%(i+1);[opts[i],opts[j]]=[opts[j],opts[i]]}
  questions.push({id,lecture:unit,section,kind,question:q,options:opts,correct:opts.indexOf(correct),explanation,source:m[1]+", source PDF p. "+p+" · CSCI 2122 Exam Workbook pp. "+m[3]+"–"+m[4]});
 }
 for(const l of raw.trim().split("\n")){if(!l.trim())continue;if(l.startsWith("#")){section=l.slice(1);continue}let a=l.split("~");if(a.length!==8)throw Error("Fields "+a.length+": "+l);add(...a)}
 if(extend)extend({add,section:s=>section=s});
 const ids=new Set(),stems=new Set();for(const q of questions){if(ids.has(q.id)||stems.has(q.question))throw Error("Duplicate "+q.id);ids.add(q.id);stems.add(q.question)}
 return {lecture:unit,questions};
}
if(typeof module!=="undefined")module.exports={meta,makeBank};