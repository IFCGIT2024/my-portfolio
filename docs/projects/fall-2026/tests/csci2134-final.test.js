"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const C=require("../csci2134-final-core.js");
const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,"../data",name),"utf8"));
const m=read("2134-final-manifest.json"),sets=m.lectures.map(l=>read("2134-final-l"+l.lecture+".json"));
const qs=C.validate(m,sets),map=new Map(qs.map(q=>[q.id,q]));
assert.equal(qs.length,790);assert.equal(new Set(qs.map(q=>q.id)).size,790);
const filters={lectures:[12,13],topic:"",kind:"all",pool:"all"};assert.equal(C.eligible(qs,filters,{}).length,153);
assert.equal(C.eligible(qs,{...filters,kind:"list"},{}).length,21);
const q=qs[0],q2=qs[1],p=C.record({},q.id,false);assert.equal(C.eligible(qs,{...filters,lectures:[10],pool:"missed"},p).length,1);assert.equal(C.record(p,q.id,true)[q.id].attempts,2);
for(const item of qs){const order=C.optionOrder(item.id,719,true);assert.deepEqual(order.slice().sort(),[0,1,2,3]);assert.deepEqual(order,C.optionOrder(item.id,719,true));assert.ok(order.includes(item.correct))}
const session={ids:[q.id,q2.id],index:0,responses:{[q.id]:q.correct},seed:1,shuffle:true,finished:false};
assert.ok(C.sessionValid(session,map));const s=C.summarize(session,map);assert.equal(s.correct,1);assert.equal(s.answered,1);assert.equal(s.unanswered.length,1);
session.responses[q2.id]=(q2.correct+1)%4;assert.deepEqual(C.summarize(session,map).wrong,[q2.id]);
assert.equal(C.sessionValid({...session,index:-1},map),false);
assert.throws(()=>C.validate(m,sets.slice(1)));
console.log("CSCI 2134: 790 question records, filters, option ordering, progress, session validation and scoring passed.");