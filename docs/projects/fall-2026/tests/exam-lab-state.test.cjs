// Functional regression harness: actual inline JS and event handlers, minimal DOM stubs.
// This verifies state and generated markup, not real-browser layout or focus.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const file = require('node:path').join(__dirname,'..','csci2122-exam-lab.html');
const html = fs.readFileSync(file,'utf8');
const dataText = html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const data = JSON.parse(dataText);
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const KEY='csci2122_exam_lab_2026_v1';
const reports=[];
function element(id='') {
 const classes=new Set(),attrs={};
 return {id,innerHTML:'',textContent:'',dataset:{},value:'',hidden:false,disabled:false,files:[],
   classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle:(x,state)=>{const yes=state===undefined?!classes.has(x):state;if(yes)classes.add(x);else classes.delete(x);return yes;}},
   setAttribute:(k,v)=>attrs[k]=String(v),getAttribute:k=>attrs[k],removeAttribute:k=>delete attrs[k],
   focus(){},scrollIntoView(){},setSelectionRange(){},click(){},remove(){},append(){},closest(){return this;}
 };
}
function harness(storage=new Map(),hash='') {
 const nodes=new Map(),events={},windowEvents={},alerts=[];
 const get=id=>{if(!nodes.has(id))nodes.set(id,element(id));return nodes.get(id)};
 get('data').textContent=dataText;
 const document={getElementById:get,body:element('body'),querySelector:()=>null,querySelectorAll:()=>[],activeElement:null,createElement:()=>element(),addEventListener:(n,f)=>(events[n]??=[]).push(f)};
 const location={hash};
 const context={document,location,history:{replaceState:(s,t,url)=>{location.hash=url.includes('#')?url.slice(url.indexOf('#')):'';}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},setInterval:()=>1,clearInterval(){},setTimeout(){},clearTimeout(){},confirm:()=>true,alert:x=>alerts.push(x),URL,URLSearchParams,Blob,console,Date,Math};
 context.window=context;context.scrollTo=()=>{};context.scrollY=0;context.addEventListener=(n,f)=>(windowEvents[n]??=[]).push(f);
 vm.createContext(context);vm.runInContext(code,context,{filename:'csci2122-exam-lab.html'});
 return {storage,context,get,alerts,eval:s=>vm.runInContext(s,context),page:()=>get('app').innerHTML,
  async emit(type,{id='',dataset={},value='',files=[],checked=false,key=''}={}){const target=Object.assign(id?get(id):element(id),{id,dataset,value,files,checked});for(const fn of events[type]||[])await fn({target,key});},
  reload(){return harness(storage,location.hash);}
 };
}
async function test(name,fn) {try {await fn();reports.push({name,pass:true});console.log('PASS',name);}catch(e){reports.push({name,pass:false,error:e.stack});console.log('FAIL',name,e.stack);}}
(async()=>{
await test('initial render and all navigation renders',async()=>{
 const h=harness();assert.match(h.page(),/CSCI 2122/);for(const mode of ['lectures','bank','bright','written','review','mock','audit','sources','historical','progress','rapid']){await h.emit('click',{dataset:{go:mode}});assert.ok(h.page().length>400,mode);}
});
await test('lecture filtering, imported question grading, source filtering and search',async()=>{
 const h=harness();await h.emit('click',{dataset:{practiceUnit:'20'}});assert.match(h.page(),/39 matching questions/);assert.match(h.page(),/U20-/);assert.ok(!h.page().includes('id="q-U01-'));
 await h.emit('change',{id:'lecture',value:'1'});assert.match(h.page(),/47 matching questions/);
 await h.emit('input',{id:'search',value:'U01-001'});assert.match(h.page(),/1 matching questions/);
 const correct=h.eval("Q.get('U01-001').options.findIndex(o=>o.correct)");await h.emit('click',{dataset:{q:'U01-001',choice:String(correct)}});assert.match(h.page(),/class="feedback /);assert.equal(h.eval("isCorrect(Q.get('U01-001'))"),true);
 await h.emit('click',{id:'resetFilters'});await h.emit('change',{id:'relation',value:'Portfolio lecture variant'});assert.match(h.page(),/951 matching questions/);
 await h.emit('input',{id:'search',value:'<script>alert(1)</script>'});assert.ok(!h.page().includes('value="<script>'));assert.match(h.page(),/0 matching questions/);
 const re=h.reload();assert.match(re.page(),/0 matching questions/);
});
await test('Brightspace revised keys and displayed reasoning Q1/13/34/40/41',async()=>{
 const h=harness();const keys={1:'E',13:null,34:null,40:'C',41:'B'};
 for(const [number,key]of Object.entries(keys)){
  await h.emit('click',{dataset:{reviewQuestion:number}});await h.emit('click',{dataset:{brreveal:`BR-MCQ-${number.padStart(2,'0')}`}});
  assert.equal(h.eval(`D.brightspace.mcq[${number-1}].key`),key);
  const steps=h.eval(`D.brightspace.mcq[${number-1}].steps`);assert.ok(steps.length>0);
  for(const s of steps)assert.ok(h.page().includes(h.eval(`esc(${JSON.stringify(s)})`)),number+' missing step');
  if(key)assert.match(h.page(),new RegExp('Expected '+key));else assert.match(h.page(),/Unscored/);
 }
});
await test('Brightspace deep-link navigation preserves the newly selected position on reload',async()=>{
 let h=harness();await h.emit('click',{dataset:{reviewQuestion:'13'}});await h.emit('click',{dataset:{brpos:'33'}});assert.equal(h.eval('brPos'),33);h=h.reload();assert.equal(h.eval('brPos'),33);
});
await test('Brightspace closed attempt remains locked after answering and reload',async()=>{
 let h=harness();await h.emit('click',{dataset:{go:'bright'}});await h.emit('click',{dataset:{brmode:'test'}});await h.emit('click',{dataset:{branswer:'E'}});
 assert.match(h.page(),/Answers hidden until submission/);assert.ok(!h.page().includes('class="feedback"'));assert.ok(!h.page().includes('data-brreveal'));
 h=h.reload();assert.equal(h.eval('brMode'),'test');assert.match(h.page(),/Answers hidden until submission/);assert.ok(!h.page().includes('data-brreveal'));assert.equal(h.eval("state.brightspace.answers['BR-MCQ-01']"),'E');
 await h.emit('click',{dataset:{brsubmit:'1'}});assert.match(h.page(),/Expected E/);assert.match(h.page(),/Correct/);
});
await test('mock answers and written feedback remain hidden until submit, with reload',async()=>{
 let h=harness();await h.emit('click',{dataset:{go:'mock'}});const exam=data.exams[0];await h.emit('click',{dataset:{start:exam.id}});
 const id=exam.mcq[0],correct=h.eval(`Q.get('${id}').options.findIndex(o=>o.correct)`);await h.emit('click',{dataset:{q:id,choice:String(correct)}});
 assert.ok(!h.page().includes('class="feedback'));assert.ok(!h.page().includes('Show hint'));assert.ok(!h.page().includes('class="source"'));
 h=h.reload();assert.equal(h.eval('activeExam'),exam.id);assert.ok(!h.page().includes('class="feedback'));
 await h.emit('click',{dataset:{exampos:'50'}});const wid=exam.written[0];await h.emit('input',{dataset:{write:wid},value:'My independent mock draft'});assert.ok(!h.page().includes('Reveal solution'));
 h=h.reload();assert.ok(h.page().includes('My independent mock draft'));assert.ok(!h.page().includes('Reveal solution'));
 await h.emit('click',{id:'submitExam'});assert.match(h.page(),/Mock results/);assert.match(h.page(),/My independent mock draft/);assert.match(h.page(),/class="feedback"/);
 await h.emit('click',{dataset:{exampos:'0'}});assert.match(h.page(),/class="feedback /);assert.match(h.page(),/1\/50/);
});
await test('submitted old Mock 3 excludes revised SYS-001 while preserving all other work',async()=>{
 const exam=data.exams.find(e=>e.id==='MOCK-3'),other=exam.mcq.find(id=>id!=='SYS-001'),otherChoice=data.questions.find(q=>q.id===other).options.findIndex(o=>o.correct),wid=exam.written[0];
 const old={contentRevision:'old-v2',legacyImported:true,answers:{},written:{},exams:{'MOCK-3':{started:Date.now()-10000,submitted:true,pos:exam.mcq.indexOf('SYS-001'),answers:{'SYS-001':0,[other]:otherChoice},written:{[wid]:{text:'Preserved earlier answer',rubric:[0,2]}}}},ui:{mode:'mock',activeExam:'MOCK-3'}};
 let h=harness(new Map([[KEY,JSON.stringify(old)]]),'#mock');
 assert.equal(h.eval("state.exams['MOCK-3'].submitted"),true);
 assert.equal(h.eval("state.exams['MOCK-3'].revisionExcluded.includes('SYS-001')"),true);
 assert.equal(h.eval("state.exams['MOCK-3'].answers['SYS-001']"),undefined);
 assert.equal(h.eval(`state.exams['MOCK-3'].answers['${other}']`),otherChoice);
 assert.equal(h.eval(`state.exams['MOCK-3'].written['${wid}'].text`),'Preserved earlier answer');
 assert.equal(h.eval("examTotal(D.exams.find(e=>e.id==='MOCK-3'),state.exams['MOCK-3'])"),49);
 assert.match(h.page(),/Content update/);assert.match(h.page(),/denominator is 49/);assert.match(h.page(),/1\/49/);
 h=h.reload();assert.equal(h.eval("state.exams['MOCK-3'].revisionExcluded.length"),1);assert.match(h.page(),/denominator is 49/);
 await h.emit('click',{dataset:{restart:'MOCK-3'}});assert.equal(h.eval("examTotal(D.exams.find(e=>e.id==='MOCK-3'),state.exams['MOCK-3'])"),50);assert.equal(h.eval("state.exams['MOCK-3'].submitted"),false);
});
await test('ordinary written draft saves and escapes HTML across reload',async()=>{
 let h=harness();await h.emit('click',{dataset:{go:'written'}});const id=h.eval('written[0].id');await h.emit('input',{dataset:{write:id},value:'Draft <script>alert(1)</script> & reasoning'});h=h.reload();assert.equal(h.eval(`state.written['${id}'].text`),'Draft <script>alert(1)</script> & reasoning');assert.ok(h.page().includes('Draft &lt;script&gt;alert(1)&lt;/script&gt; &amp; reasoning'));await h.emit('click',{dataset:{reveal:id}});assert.match(h.page(),/Self-mark against 5 points/);
});
await test('rapid ten-question round locks feedback, reloads and submits into progress',async()=>{
 let h=harness();await h.emit('click',{dataset:{go:'rapid'}});await h.emit('click',{dataset:{rapidStart:'1'}});assert.equal(h.eval('state.rapid.ids.length'),10);
 const ids=h.eval('[...state.rapid.ids]'),id=ids[0],choice=h.eval(`Q.get('${id}').options.findIndex(o=>o.correct)`);await h.emit('click',{dataset:{rapidChoice:String(choice)}});
 assert.ok(!h.page().includes('class="feedback'));assert.ok(!h.page().includes('rapid-guide-title'));assert.ok(!h.page().includes('class="source"'));assert.equal(h.eval(`state.answers['${id}']`),undefined);
 h=h.reload();assert.equal(h.eval('state.rapid.ids[0]'),id);assert.equal(h.eval('state.rapid.answers[state.rapid.ids[0]]'),choice);assert.ok(!h.page().includes('class="feedback'));
 await h.emit('click',{dataset:{rapidSubmit:'1'}});assert.match(h.page(),/Short-round results/);assert.match(h.page(),/1\/10/);assert.match(h.page(),/class="feedback /);assert.equal(h.eval(`state.answers['${id}']`),choice);
});
await test('rapid expiry on reload auto-submits without revealing prior to deadline',async()=>{
 let h=harness();await h.emit('click',{dataset:{go:'rapid'}});await h.emit('click',{dataset:{rapidStart:'1'}});h.eval('state.rapid.started = Date.now()-700000; state.rapid.deadline=state.rapid.started+600000; save()');h=h.reload();assert.equal(h.eval('state.rapid.submitted'),true);assert.match(h.page(),/Time ended/);
});
await test('legacy history preserved with no invented distractor and old key unchanged',async()=>{
 const legacy={progress:{'U01-001':{attempts:3,correctAttempts:1,lastCorrect:false},'U06-009':{attempts:2,correctAttempts:2,lastCorrect:true}},session:null};const raw=JSON.stringify(legacy),storage=new Map([['csci2122-final-v1',raw]]);let h=harness(storage);
 assert.equal(h.eval("state.legacy['U01-001'].lastCorrect"),false);assert.equal(h.eval("state.answers['U01-001']"),undefined);assert.equal(h.eval("state.legacy['MOD-014'].lastCorrect"),true);assert.equal(storage.get('csci2122-final-v1'),raw);
 await h.emit('click',{dataset:{go:'bank'}});await h.emit('input',{id:'search',value:'U01-001'});assert.match(h.page(),/last answered incorrectly/);assert.ok(!/aria-pressed="true"/.test(h.page()));
 await h.emit('click',{dataset:{go:'progress'}});assert.match(h.page(),/2 earlier lecture results/);assert.match(h.page(),/no answer choice is invented/);
 h=h.reload();assert.equal(storage.get('csci2122-final-v1'),raw);
});
await test('malformed localStorage and malformed import sanitize safely',async()=>{
 for(const raw of ['{','null','[]','"wrong"',JSON.stringify({answers:{bad:0,'SYS-001':999},written:[],exams:'oops',ui:{mode:'unknown',filt:[]},brightspace:{answers:[]},rapid:{ids:[]}})]){
  const h=harness(new Map([[KEY,raw]]));assert.ok(h.page().length>400);assert.equal(h.eval('Object.keys(state.answers).length'),0);
 }
 const h=harness();await h.emit('click',{dataset:{go:'progress'}});const before=h.eval('JSON.stringify(state)');await h.emit('change',{id:'importFile',files:[{text:async()=>'{'}]});assert.equal(h.eval('JSON.stringify(state)'),before);assert.ok(h.alerts.length);
 await h.emit('change',{id:'importFile',files:[{text:async()=>JSON.stringify({state:{answers:{'SYS-001':-1},written:[],exams:[],ui:{mode:'bank',filt:{search:'<img src=x onerror=alert(1)>'}}}})}]});assert.equal(h.eval('Object.keys(state.answers).length'),0);assert.ok(!h.page().includes('value="<img'));assert.ok(h.page().length>400);
});
await test('mobile menu closes on section navigation and Escape (state-only)',async()=>{
 const h=harness();await h.emit('click',{id:'menu'});assert.equal(h.get('sidebar').classList.contains('open'),true);assert.equal(h.get('menu').getAttribute('aria-expanded'),'true');assert.equal(h.get('menu-shade').hidden,false);
 await h.emit('click',{dataset:{go:'bank'}});assert.equal(h.get('sidebar').classList.contains('open'),false);assert.equal(h.get('menu-shade').hidden,true);
 await h.emit('click',{id:'menu'});await h.emit('keydown',{key:'Escape'});assert.equal(h.get('sidebar').classList.contains('open'),false);
});
process.exitCode=reports.some(r=>!r.pass)?1:0;
console.log(JSON.stringify({passed:reports.filter(r=>r.pass).length,failed:reports.filter(r=>!r.pass).length}));
})();
