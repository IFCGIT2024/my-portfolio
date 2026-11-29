"use strict";
const E=LabEngine,M=TraceModel,$=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const label=s=>s==="acc"?"accept":s==="rej"?"reject":s;
const option=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
function tape(c,move=null){if(!c)return "<p>Not recorded.</p>";const keys=Object.keys(c.tape).map(Number),min=Math.min(-2,c.head-2,...keys),max=Math.max(2,c.head+2,...keys);let h='<div class="tape">';for(let i=min;i<=max;i++){let v=c.tape[i]||"#";h+='<div data-cell="'+i+'" class="cell '+(i===c.head?"head ":"")+(move!==null&&i===c.head+move?"target":"")+'"><div class="pointer">'+(i===c.head?"▼":"")+'</div><div class="digit">'+esc(E.fmt(v))+'</div><div class="idx">'+i+'</div></div>';}return h+"</div>";}

function config(m,c){if(!c)return "Not recorded";if(m.type==="ram")return "PC "+(c.pc===-1?"HALT":c.pc+1)+" · "+c.r.map((v,i)=>"r"+i+"="+v).join("  ")+" · input "+c.ip+" · output ["+c.out.join(", ")+"]";let k=Object.keys(c.tape).map(Number),lo=Math.min(c.head,...k),hi=Math.max(c.head,...k),a=[];for(let i=lo;i<=hi;i++)a.push((i===c.head?"[":"")+E.fmt(c.tape[i]||"#")+(i===c.head?"]":""));return label(c.state)+" · head "+c.head+" · "+a.join(" ");}

function graph(m,id,c,draft,review=false,prefix='main'){let pos={},w=900,h=440;
const addPos={s0:[75,110],s1:[210,110],s2:[350,110],s3:[505,110],s4:[670,110],acc:[830,110],s5:[505,245],s6:[350,245],s7:[350,365],s8:[210,365],s9:[75,365]};
if(id==="add"){pos=addPos;h=470;}else{const a=m.states;w=720;h=340;const non=a.filter(s=>!["acc","rej"].includes(s)),end=a.filter(s=>["acc","rej"].includes(s));non.forEach((s,i)=>{const x=90+(i%3)*190,y=85+Math.floor(i/3)*155;pos[s]=[x,y];});end.forEach((s,i)=>pos[s]=[650,85+i*155]);}
let g='<svg class="diagram" viewBox="-55 -65 '+(w+110)+' '+(h+120)+'" role="group" aria-label="State diagram"><defs><marker id="'+prefix+'-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="#8194ae"/></marker></defs>';
const groups={};for(const r of m.groups)(groups[r[0]+":"+r[2]]??=[]).push(r);
const special={
"s3:s7":["M528 120 C735 170 690 365 376 365",650,298],
"s8:s2":["M220 340 L337 136",250,265],
"s9:s2":["M90 344 Q190 170 327 122",126,230],
"s6:s2":["M350 220 L350 137",414,165],
"s7:s6":["M350 339 L350 272",414,300],
"s5:s6":["M479 245 L377 245",430,266],
"s7:s8":["M324 365 L237 365",280,350],
"s8:s9":["M184 365 L102 365",144,350],
"s5:s5":["M520 266 C560 318 457 318 490 266",545,320],
"s7:s7":["M335 386 C300 430 400 430 365 386",430,427],
"s9:s9":["M52 354 C5 320 5 410 52 377",82,425]};
for(const [key,rs] of Object.entries(groups)){let [a,b]=key.split(":"),[x,y]=pos[a],[u,v]=pos[b],path,lx,ly;const custom=id==="add"?special[key]:null;if(custom){[path,lx,ly]=custom;}else if(a===b){path="M"+(x-14)+" "+(y-22)+" C"+(x-58)+" "+(y-85)+" "+(x+58)+" "+(y-85)+" "+(x+14)+" "+(y-22);lx=x;ly=y-81;}else{const dx=u-x,dy=v-y,len=Math.hypot(dx,dy),nx=dx/len,ny=dy/len,rev=groups[b+":"+a],bend=rev?35:0;const sx=x+26*nx,sy=y+26*ny,ex=u-28*nx,ey=v-28*ny;path="M"+sx+" "+sy+" Q"+((x+u)/2-ny*bend)+" "+((y+v)/2+nx*bend)+" "+ex+" "+ey;lx=(x+u)/2-ny*(bend/2+12);ly=(y+v)/2+nx*(bend/2+12)-5;if(id==="add"&&dy===0){ly=y-17;}}
g+='<path class="edge" d="'+path+'" marker-end="url(#'+prefix+'-arrow)"/>';
const lines=review?[]:rs.map(r=>r[1].split("").map(E.fmt).join(",")+(r[3]===null?" → ":" → "+E.fmt(r[3])+",")+(r[4]===1?"R":"L"));
if(id==="add"||m.states.length<=5){lines.forEach((l,i)=>{g+='<text class="edge-label" text-anchor="middle" x="'+lx+'" y="'+(ly+i*16)+'">'+esc(l)+'</text>';});}}
for(const [s,[x,y]] of Object.entries(pos)){g+='<g class="node '+(s===c.state?"current ":"")+(!review&&s===draft.state?"selected":"")+'" data-state="'+s+'" tabindex="'+(review?-1:0)+'" role="'+(review?"img":"button")+'" aria-label="Select next state '+esc(label(s))+'"><circle cx="'+x+'" cy="'+y+'" r="25"/><text x="'+x+'" y="'+(y+6)+'" text-anchor="middle">'+esc(s)+'</text></g>';}g+='</svg>';return g;}

class TraceView{
 constructor(){this.session=null;this.reviewData=null;this.$=$;}
 setSession(s){this.session=s;this.reviewData=null;$("machine").value=s.id;$("input").innerHTML=s.m.inputs.map(v=>option(v,v)).join("");$("input").value=s.input;$("description").textContent=s.m.desc;this.render();}
 render(){const s=this.session,m=s.m,c=this.reviewData?.shown||s.history.current,d=this.reviewData?M.InputValidator.draft(m,c):s.visibleDraft;$("ruleDetails").classList.toggle("hidden",m.type!=="tm");$("tm").classList.toggle("hidden",m.type!=="tm");$("ram").classList.toggle("hidden",m.type!=="ram");if(m.type==="tm")this.tm(s,c,d);else this.ram(s,c,d);this.nav();this.history();}
 tm(s,c,d){const m=s.m;$("tmStatus").textContent="Current state: "+label(c.state)+" · head "+c.head+" · read "+E.fmt(E.read(c));$("writeChoices").innerHTML=M.InputValidator.alphabet(m).map(v=>'<button type="button" data-write="'+esc(v)+'">'+esc(E.fmt(v))+'</button>').join("");$("graph").innerHTML=graph(m,s.id,c,d);$("stateButtons").innerHTML=m.states.map(v=>'<button type="button" data-state="'+esc(v)+'">'+esc(label(v))+'</button>').join("");$("rules").innerHTML=m.groups.map(r=>'<div class="rule-row '+(r[0]===c.state?"current":"")+'">'+esc(r[0]+" → "+r[2]+" : "+r[1].split("").map(E.fmt).join(",")+" → "+(r[3]===null?"same":E.fmt(r[3]))+", "+(r[4]===1?"R":"L"))+'</div>').join("");this.selection();}
 ram(s,c,d){const m=s.m;$("program").innerHTML=m.program.map((v,i)=>'<button type="button" data-pc="'+i+'" class="'+(i===c.pc?"current":"")+'">'+(i+1)+'. '+esc(E.instr(v))+'</button>').join("")+'<button type="button" data-pc="-1">HALTED</button>';$("ramCurrent").innerHTML='<p class="status">'+esc(c.pc===-1?"HALTED":"Instruction "+(c.pc+1)+": "+E.instr(m.program[c.pc]))+'</p><p>'+esc(c.r.map((v,i)=>"r"+i+" = "+v).join(" · "))+'</p><p>Input: '+esc(s.input.split(",").map((v,i)=>i===c.ip?"["+v+"]":v).join(" "))+' · consumed '+c.ip+'</p><p>Output: ['+esc(c.out.join(", "))+']</p>';$("registers").innerHTML=d.r.map((v,i)=>'<label>r'+i+'<input type="number" min="0" step="1" data-reg="'+i+'" value="'+esc(v)+'"></label>').join("");$("ip").value=d.ip;$("ip").max=s.input.split(",").length;$("out").value=d.out;this.selection();}
 selection(){const s=this.session,c=this.reviewData?.shown||s.history.current,d=this.reviewData?M.InputValidator.draft(s.m,c):s.visibleDraft,locked=!s.editable;const select=(id,attr,val)=>{$(id).querySelectorAll("["+attr+"]").forEach(b=>{const chosen=b.getAttribute(attr)===String(val);b.classList.toggle("chosen",chosen);b.setAttribute("aria-pressed",String(chosen));b.disabled=locked;});};
 if(s.m.type==="tm"){$("readSymbol").textContent=E.fmt(E.read(c));$("tape").innerHTML=tape(c,d.move);select("writeChoices","data-write",d.write);select("moveChoices","data-move",d.move);select("stateButtons","data-state",d.state);$("graph").querySelectorAll("[data-state]").forEach(n=>{n.classList.toggle("selected",n.getAttribute("data-state")===d.state);n.setAttribute("aria-disabled",String(locked));n.setAttribute("tabindex",locked?"-1":"0");});$("tmDraft").textContent=locked?"Saved configuration": "Read "+E.fmt(E.read(c))+" → write "+(d.write===null?"?":E.fmt(d.write))+" · move "+(d.move===null?"?":d.move===1?"R":"L")+" · next "+(d.state===null?"?":label(d.state));}
 else{select("program","data-pc",d.pc);$("registers").querySelectorAll("input").forEach(x=>x.disabled=locked);$("ip").disabled=locked;$("out").disabled=locked;$("ramDraft").textContent=locked?"Saved configuration":"Next instruction: "+(d.pc===null?"not selected":d.pc===-1?"HALTED":d.pc+1);}
 this.stages(s,d,locked);this.nav();}
 stages(s,d,locked){
  if(s.m.type==="tm"){const fields=[["stageWrite","statusWrite",d.write],["stageMove","statusMove",d.move],["stageState","statusState",d.state]],active=fields.findIndex(x=>x[2]===null);
   fields.forEach(([id,status,value],i)=>{const el=$(id);el.classList.toggle("active",!locked&&i===active);el.classList.toggle("done",!locked&&value!==null);el.classList.toggle("waiting",!locked&&active>=0&&i>active&&value===null);el.classList.remove("error-stage");$(status).textContent=locked?"":value!==null?"✓ Selected":i===active?"Your turn":"Next";});
   $("moveChoices").querySelectorAll("button").forEach(b=>b.disabled=locked||d.write===null);
   $("stateButtons").querySelectorAll("button").forEach(b=>b.disabled=locked||d.write===null||d.move===null);
   $("graph").querySelectorAll("[data-state]").forEach(n=>{const off=locked||d.write===null||d.move===null;n.setAttribute("aria-disabled",String(off));n.setAttribute("tabindex",off?"-1":"0");});
  }else{$("ip").classList.remove("error-cell");$("out").classList.remove("error-cell");for(const id of ["ramValues","ramProgram"]){$(id).classList.remove("error-stage");$(id).classList.toggle("active",!locked&&(id==="ramValues"?d.pc===null:d.pc!==null));}}
 }
 nav(){const s=this.session,h=s.history,c=h.current;$("count").textContent=this.reviewData?"Review "+this.reviewData.i+" / "+(Math.max(h.frames.length,s.reference.length)-1):"Step "+h.index+" / "+(h.frames.length-1);$("undo").disabled=s.revealed||h.frames.length<=1;$("back").disabled=s.revealed||h.index===0;$("advance").disabled=s.revealed||(h.latest&&E.terminal(s.m,c));$("advance").textContent=h.latest?"Save step →":"Next saved →";$("advance").classList.toggle("ready",s.editable&&s.validation().ok);$("latest").disabled=s.revealed||h.latest;$("check").disabled=s.revealed;$("hint").textContent=s.revealed?"Review mode: use ← / → to compare steps.":!h.latest?"Saved history · read-only. → advances to the next saved step.":E.terminal(s.m,c)?"Halted. Check your attempt or reset.":s.m.type==="tm"?(s.draft.write===null?"1 · Choose the symbol to write.":s.draft.move===null?"2 · Choose left or right.":s.draft.state===null?"3 · Choose the next state.":"Ready! Save step or press →."):"Edit registers/tapes, select next instruction, then Save step.";}
 history(){const s=this.session;$("history").innerHTML=s.history.frames.map((c,i)=>'<button type="button" data-step="'+i+'" '+(s.revealed?"disabled ":"")+'class="'+(i===s.history.index?"chosen":"")+'">'+esc(i+". "+config(s.m,c))+'</button>').join("");}
 feedback(message,error=false){$("feedback").textContent=message;$("feedback").className="feedback "+(error?"error":"");}
 storage(ok){$("saved").textContent=ok?"Saved in this browser":"Browser storage unavailable; saved in this session only.";}
 clearReview(){this.reviewData=null;$("review").classList.add("hidden");$("reviewControls").classList.add("hidden");}
 reviewFrame(i){
  const s=this.session,max=Math.max(s.history.frames.length,s.reference.length)-1,a=s.history.frames[i],b=s.reference[i],shown=a||b,ok=E.same(s.m,a,b),diff=[];
  this.reviewData={i,shown};this.render();$("seek").max=max;$("seek").value=i;$("reviewPrev").disabled=i===0;$("reviewNext").disabled=i===max;
  $("review").className="review-inline "+(ok?"good":"error");$("result").textContent=ok?"Step "+i+" matches":!a?"Step "+i+" not yet saved":!b?"Extra step "+i:"Mismatch at step "+i;
  $("resultDetail").textContent=ok?"Your saved configuration matches the reference.":!a?"Your attempt ended before this step. Showing the reference configuration.":!b?"The reference machine already halted. Showing your extra saved step.":"Showing your saved configuration. Red marks indicate differences from the reference.";
  if(a&&b&&!ok&&s.m.type==="tm"){
    if(a.state!==b.state){diff.push("State: "+label(a.state)+"; expected "+label(b.state));$("stageState").classList.add("error-stage");$("graph").querySelectorAll("[data-state]").forEach(n=>{if(n.getAttribute("data-state")===a.state)n.classList.add("error-node");});}
    if(a.head!==b.head){diff.push("Head: "+a.head+"; expected "+b.head);$("stageMove").classList.add("error-stage");}
    const keys=new Set([...Object.keys(a.tape),...Object.keys(b.tape)]);
    for(const k of keys)if((a.tape[k]||"#")!==(b.tape[k]||"#")){diff.push("Cell "+k+": "+E.fmt(a.tape[k]||"#")+"; expected "+E.fmt(b.tape[k]||"#"));$("stageWrite").classList.add("error-stage");}
    const badKeys=[...keys].filter(k=>(a.tape[k]||"#")!==(b.tape[k]||"#"));
    if(a.head!==b.head)badKeys.push(String(a.head));
    $("tape").querySelectorAll("[data-cell]").forEach(n=>{if(badKeys.includes(n.getAttribute("data-cell")))n.classList.add("error-cell");});
  }else if(a&&b&&!ok){
    if(a.pc!==b.pc){diff.push("PC: "+(a.pc===-1?"HALTED":a.pc+1)+"; expected "+(b.pc===-1?"HALTED":b.pc+1));$("ramProgram").classList.add("error-stage");$("program").querySelectorAll("[data-pc]").forEach(n=>{if(Number(n.getAttribute("data-pc"))===a.pc)n.classList.add("error-node");});}
    if(a.ip!==b.ip){diff.push("Input consumed: "+a.ip+"; expected "+b.ip);$("ip").classList.add("error-cell");}
    a.r.forEach((val,j)=>{if(val!==b.r[j]){diff.push("r"+j+": "+val+"; expected "+b.r[j]);$("registers").querySelectorAll("[data-reg]").forEach(n=>{if(Number(n.getAttribute("data-reg"))===j)n.classList.add("error-cell");});}});
    if(JSON.stringify(a.out)!==JSON.stringify(b.out)){diff.push("Output ["+a.out.join(", ")+"]; expected ["+b.out.join(", ")+"]");$("out").classList.add("error-cell");}
    if(a.ip!==b.ip||a.r.some((val,j)=>val!==b.r[j])||JSON.stringify(a.out)!==JSON.stringify(b.out))$("ramValues").classList.add("error-stage");
  }
  $("difference").textContent=diff.join(" · ");$("difference").className=ok?"good":"bad";
  if(ok&&i===max){$("result").textContent="Perfect trace!";$("resultDetail").textContent="All "+i+" saved steps match.";}
 }

}
class TraceController{
 constructor(view,storage){this.view=view;this.storage=storage;this.session=null;this.reviewIndex=0;this.result=null;this.timer=null;$("machine").innerHTML=Object.entries(E.machines).map(([k,m])=>option(k,m.name)).join("");this.bind();const saved=storage.load();if(saved&&E.machines[saved.id]&&E.machines[saved.id].inputs.includes(saved.input))this.start(saved.id,saved.input,saved.attempt);else this.start("add","1+1");}
 persist(){this.view.storage(this.storage.save(this.session));}
 start(id,input,restored){this.stop();this.session=new M.TraceSession(id,input,restored);this.view.clearReview();this.view.setSession(this.session);this.view.feedback(this.session.m.type==="tm"?"Start by choosing the symbol to write.":"Update the registers and choose the next instruction.");this.persist();}
 edit(k,v){const s=this.session;if(!s.editable)return;if(s.m.type==="tm"&&((k==="move"&&s.draft.write===null)||(k==="state"&&(s.draft.write===null||s.draft.move===null)))){this.view.feedback("Complete the highlighted step first.",true);return;}if(this.session.edit(k,v)){this.view.selection();this.view.feedback("");}}
 moveTo(i){if(this.session.revealed)return;this.session.history.go(i);this.view.render();this.view.feedback(this.session.history.latest?"Latest saved step.":"Viewing saved history; no steps deleted.");}
 advance(){if(this.session.revealed){this.reviewGo(this.reviewIndex+1);return;}const r=this.session.advance();if(!r.ok){this.view.feedback(r.error,true);return;}this.view.render();if(r.kind==="save"){this.persist();this.view.feedback("Saved step "+this.session.history.index+(E.terminal(this.session.m,this.session.history.current)?" · halted. Check your attempt.":"."));}else this.view.feedback("Viewing step "+this.session.history.index+".");}
 undo(){if(this.session.undo()){this.view.render();this.persist();this.view.feedback("Undid last saved step. You can now replace it.");}}
 reset(){this.stop();this.session.reset();this.view.clearReview();this.view.render();this.persist();this.view.feedback("Reset to step 0. Your original input is restored.");}
 check(){this.stop();this.result=this.session.check();$("reviewControls").classList.remove("hidden");$("resume").textContent=this.result.perfect?"Return to attempt":this.result.incomplete?"Continue attempt":"Resume before first error";this.view.feedback("Playing your saved trace. Pauses on first mismatch.");this.beginPlayback();}
 reviewGo(i){this.reviewIndex=Math.max(0,Math.min(i,Math.max(this.session.history.frames.length,this.session.reference.length)-1));this.view.reviewFrame(this.reviewIndex);}
 beginPlayback(){this.stop();this.reviewGo(0);$("play").textContent="Pause";const limit=this.result.first<0?this.session.reference.length-1:this.result.first;if(limit===0){this.stop();return;}this.timer=setInterval(()=>{if(this.reviewIndex>=limit){this.stop();return;}this.reviewGo(this.reviewIndex+1);if(this.reviewIndex>=limit){this.stop();this.view.feedback(this.result.perfect?"All steps match.":this.result.incomplete?"Correct so far — unfinished.":"Paused at first mismatch. Resume to fix it.");}},550);}
 stop(){if(this.timer!==null){clearInterval(this.timer);this.timer=null;}$("play").textContent="▶ Replay";}
 resume(){this.stop();this.session.resume(this.result.first);this.view.clearReview();this.view.render();this.persist();this.view.feedback("Ready to continue.");}
 bind(){const click=(id,attr,key,convert=x=>x)=>$(id).addEventListener("click",e=>{const n=e.target.closest("["+attr+"]");if(n)this.edit(key,convert(n.getAttribute(attr)));});
 click("writeChoices","data-write","write");click("moveChoices","data-move","move",Number);click("stateButtons","data-state","state");click("graph","data-state","state");click("program","data-pc","pc",Number);
 $("graph").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){const n=e.target.closest("[data-state]");if(n){e.preventDefault();this.edit("state",n.getAttribute("data-state"));}}});
 $("registers").addEventListener("input",e=>{if(e.target.hasAttribute("data-reg"))this.session.edit("reg",[Number(e.target.getAttribute("data-reg")),e.target.value]);});
 $("ip").addEventListener("input",e=>this.session.edit("ip",e.target.value));$("out").addEventListener("input",e=>this.session.edit("out",e.target.value));
 $("back").onclick=()=>this.moveTo(this.session.history.index-1);$("advance").onclick=()=>this.advance();$("latest").onclick=()=>this.moveTo(this.session.history.frames.length-1);$("undo").onclick=()=>this.undo();$("reset").onclick=()=>this.reset();$("check").onclick=()=>this.check();
 $("history").addEventListener("click",e=>{const n=e.target.closest("[data-step]");if(n)this.moveTo(Number(n.getAttribute("data-step")));});
 $("machine").onchange=e=>this.start(e.target.value,E.machines[e.target.value].inputs[0]);$("input").onchange=e=>this.start(this.session.id,e.target.value);$("random").onclick=()=>{const s=this.session,a=s.m.inputs.filter(v=>v!==s.input);this.start(s.id,a[Math.floor(Math.random()*a.length)]||s.input);};
 $("reviewPrev").onclick=()=>{this.stop();this.reviewGo(this.reviewIndex-1);};$("reviewNext").onclick=()=>{this.stop();this.reviewGo(this.reviewIndex+1);};$("seek").oninput=e=>{this.stop();this.reviewGo(Number(e.target.value));};$("resume").onclick=()=>this.resume();$("play").onclick=()=>{if(this.timer!==null)this.stop();else this.beginPlayback();};
 document.addEventListener("keydown",e=>{if(e.defaultPrevented||e.repeat)return;const fieldTarget=e.target;if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==="z"&&!(fieldTarget&&(fieldTarget.isContentEditable||fieldTarget.closest("input,textarea,select,[contenteditable=true]")))){e.preventDefault();this.undo();return;}if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;const t=e.target,field=t&&(t.isContentEditable||t.closest("input,textarea,select,[contenteditable=true]"));if(field)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();if(this.session.revealed){this.stop();this.reviewGo(this.reviewIndex+(e.key==="ArrowRight"?1:-1));}else if(e.key==="ArrowLeft")this.moveTo(this.session.history.index-1);else this.advance();}else if(e.key==="Enter"&&!(t&&t.closest("button,[role=button],a"))&&!this.session.revealed){e.preventDefault();this.advance();}});}
}
const controller=new TraceController(new TraceView(),new M.TraceStorage(window.localStorage,"csci2115-trace-lab-v1"));
