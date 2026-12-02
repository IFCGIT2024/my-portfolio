"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const C=require("../csci2122-final-core.js"),read=n=>JSON.parse(fs.readFileSync(path.join(__dirname,"../data",n),"utf8"));
const m=read("2122-final-manifest.json"),sup=read("2122-final-supplement.json").byUnit,sets=m.lectures.map(l=>{const set=read("2122-final-u"+l.lecture+".json");set.questions.push(...(sup[l.lecture]||[]));return set});
const qs=C.validate(m,sets),map=new Map(qs.map(q=>[q.id,q]));assert.equal(qs.filter(q=>q.lecture<20).length,913);
assert.equal(qs.filter(q=>q.lecture===20).length,39);
assert.equal(qs.length,952);assert.equal(new Set(qs.map(q=>q.question)).size,qs.length);
assert.equal(m.lectures.length,20);assert.equal(m.lectures.reduce((n,l)=>n+l.pages,0),364);
const interrupts=m.lectures.find(l=>l.lecture===20);
assert.ok(fs.existsSync(path.join(__dirname,"..",interrupts.sourceUrl)));
assert.equal(interrupts.walkthroughs.length,6);
assert.deepEqual(interrupts.uncovered,[]);
for(const l of m.lectures){const actual=qs.filter(q=>q.lecture===l.lecture);assert.equal(actual.length,l.count);for(const k of ["recall","application","list"])assert.equal(actual.filter(q=>q.kind===k).length,l.kinds[k]);assert.equal(C.eligible(qs,{lectures:[l.lecture],topic:"",kind:"all",pool:"all"},{}).length,l.count);}

for(const q of qs){const p=C.optionOrder(q.id,47,true);assert.deepEqual(p.slice().sort(),[0,1,2,3]);assert.deepEqual(p,C.optionOrder(q.id,47,true));}
const a=qs[0],b=qs[1],s={ids:[a.id,b.id],index:0,responses:{[a.id]:a.correct,[b.id]:(b.correct+1)%4},seed:9,shuffle:true,finished:false};assert.ok(C.sessionValid(s,map));assert.equal(C.summarize(s,map).correct,1);assert.deepEqual(C.summarize(s,map).wrong,[b.id]);let p=C.record({},b.id,false);assert.equal(C.eligible(qs,{lectures:[b.lecture],topic:"",kind:"all",pool:"missed"},p).length,1);p=C.record(p,b.id,true);assert.equal(p[b.id].correctAttempts,1);assert.equal(p[b.id].attempts,2);
console.log("CSCI 2122: 952 questions, 20 sections, 364 original PDF pages, filters, choices and scoring validated.");
