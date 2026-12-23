"use strict";
const assert=require("node:assert/strict");
const studio="../docs/projects/fall-2026/studio/";
const A=require(studio+"activities.js");
const L=require(studio+"learning.js");
const F=require(studio+"foundations.js");
const P=require(studio+"projects.js");
const skills=new Set(L.skills.map(s=>s.id)),covered=new Set();
let programs=0,items=0,alternatives=0;
for(const engine of [F,P]){
  for(const info of engine.families){
    for(const seed of [0,1,2,3,11,2134,4294967295]){
      for(const depth of [1,2,3]){
        for(const bug of new Set(["clean",...info.bugs.map(b=>b.id)])){
          const cfg={family:info.id,seed,depth,size:(seed%3)+1,bug};
          const m=engine.make(cfg);
          const data=A.matrix(m,engine,cfg,info);
          assert.ok(data.targets.length,JSON.stringify(cfg));
          assert.ok(A.challenge(data,data.rows.map(c=>c.expected)).pass);
          assert.ok(!A.challenge(data,data.rows.map(()=>"not an outcome")).pass);
          assert.ok(!A.challenge(data,[]).pass);
          const suite=data.rows.map(row=>row.expected);
          for(let i=0;i<suite.length;i++){
            const s=suite.slice();s[i]="";
            if(A.challenge(data,s).pass){alternatives++;break;}
          }
          const c=m.completion;
          assert.equal(m.reference[c.file].split(c.before).length,2);
          assert.ok(m.trace.every(s=>s.step&&s.stack.length>0&&s.vars));
          assert.equal(m.cases[0].actual,m.actual);
          assert.equal(m.cases[0].call,m.call);
          programs++;
          for(const step of A.steps){
            if(!m.relations&&["design","integrate"].includes(step.id))continue;
            const t=A.offer(step.id,m,seed);
            assert.ok(t.title&&t.prompt&&skills.has(t.skill));covered.add(t.skill);items++;
            if(t.id==="debug"){
              const choices=new Set(["clean",...info.bugs.map(b=>b.id)]);
              assert.equal([...choices].filter(id=>A.grade(t,id,bug)==="pass").length,1);continue;
            }
            if(t.id==="probe")continue;
            if(["exposure","production"].includes(t.kind)){
              assert.equal(A.grade(t,"good work",bug),"unverified");continue;
            }
            assert.ok(t.answer&&t.why,JSON.stringify({cfg,t}));
            assert.equal(A.grade(t,t.answer,bug),"pass");
            assert.notEqual(A.grade(t,"???",bug),"pass");
            if(t.id==="complete"){
              for(const alt of t.options)assert.equal(A.grade(t,alt),"pass");
              assert.equal(A.grade(t,"a different solution"),"unverified");
            }
            if(t.id==="guard"){
              assert.equal([...t.answer].sort().join(""),"ABC");
              assert.ok(t.call.split("\n")[t.answer.charCodeAt(0)-65].includes("new Object()"));
            }
          }
        }
      }
    }
  }
}
assert.deepEqual(covered,skills);
assert.equal(A.grade({answer:"IOException"},"java.lang.IOException"),"miss");
assert.equal(A.grade({answer:"IOException"},"java.io.IOException"),"pass");
assert.equal(A.grade({answer:"IllegalArgumentException"},"java.io.IllegalArgumentException"),"miss");
assert.equal(A.grade({id:"recall",answer:"@throws"},"@exception"),"pass");
assert.ok(alternatives>0);
console.log("Activity integration passed",{programs,items,alternateSuites:alternatives,skills:covered.size});
