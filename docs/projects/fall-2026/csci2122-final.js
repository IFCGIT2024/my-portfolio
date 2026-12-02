(()=>{"use strict";
const C=window.CSCI2122Final,$=id=>document.getElementById(id),KEY="csci2122-final-v1",letters=["A","B","C","D"],kindLabels={recall:"Recall",list:"List recall",application:"Application"};
let manifest,questions=[],map=new Map(),saved=readSaved(),progress=saved.progress||{},session=saved.session||null,practiceMode="setup",view="practice",bankMode="questions",bankSelection=[];const requestedUnit=Number(new URLSearchParams(location.search).get("unit"));
const questionJump = window.ExamNavigation.createQuestionJump($("jump-question"), index => {
 if (session && index !== session.index) move(index - session.index);
});
function readSaved(){try{const s=JSON.parse(localStorage.getItem(KEY)||"{}");return s&&typeof s==="object"?s:{}}catch{return {}}}
function save(){
 try{localStorage.setItem(KEY,JSON.stringify({progress,session}))}
 catch{$("storage-note").textContent="Progress is available for this visit. This browser could not save it for later."}
}
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function setVisible(id,on){$(id).hidden=!on}
function fmt(n){return n.toLocaleString()}
function option(label,value){const o=el("option",label);o.value=value;return o}
function slideLink(lecture, label, page) {
 const link=el("a",label);
 link.href=lecture.sourceUrl+(page?"#page="+page:"");
 return link;
}
function questionSource(question, className, prefix="") {
 const note=el("p",prefix,className);
 const lecture=manifest.lectures.find(item=>item.lecture===question.lecture);
 const page=question.source.match(/source PDF p\. (\d+)/);
 if(lecture.sourceUrl && page) note.append(slideLink(lecture,question.source,page[1]));
 else note.append(document.createTextNode(question.source));
 return note;
}
function titleFor(n){return manifest.lectures.find(l=>l.lecture===n)?.title||"Lecture "+n}
function row(label,value){const x=el("div",undefined,"result-row");x.append(el("span",label),el("strong",value));return x}
async function load(){
 try{
  const m=await fetch("data/2122-final-manifest.json",{cache:"no-store"});if(!m.ok)throw Error("Manifest HTTP "+m.status);manifest=await m.json();
  const sets=await Promise.all(manifest.lectures.map(async l=>{const r=await fetch("data/2122-final-u"+l.lecture+".json",{cache:"no-store"});if(!r.ok)throw Error("Lecture "+l.lecture+": HTTP "+r.status);return r.json()}));
  const supplementResponse=await fetch("data/2122-final-supplement.json",{cache:"no-store"});if(!supplementResponse.ok)throw Error("Supplement HTTP "+supplementResponse.status);const supplement=(await supplementResponse.json()).byUnit;
  for(const set of sets)set.questions.push(...(supplement[set.lecture]||[]));
  questions=C.validate(manifest,sets);map=new Map(questions.map(q=>[q.id,q]));
  progress=Object.fromEntries(Object.entries(progress||{}).filter(([id,p])=>map.has(id)&&p&&Number.isInteger(p.attempts)&&p.attempts>0&&Number.isInteger(p.correctAttempts)&&p.correctAttempts>=0&&p.correctAttempts<=p.attempts&&typeof p.lastCorrect==="boolean"));
  const previousSession=session;
  session=C.restoreSession(session,map);
  if(session!==previousSession||Object.keys(progress).length!==Object.keys(saved.progress||{}).length)save();
  setVisible("loading",false);buildSetup();buildCoverage();buildBankFilters();buildWalkthroughs();updateProgress();window.ExamNavigation.init(manifest.lectures,selectLecture);switchView();
 }catch(e){setVisible("loading",false);$("error-text").textContent=e.message;setVisible("error",true)}
}
function buildSetup(){
 const box=$("lectures");for(const l of manifest.lectures){const label=el("label",undefined,"lecture-choice"),input=el("input");input.type="checkbox";input.value=l.lecture;input.checked=!manifest.lectures.some(m=>m.lecture===requestedUnit)||l.lecture===requestedUnit;input.addEventListener("change",updateTopics);const txt=el("span");txt.append(el("strong",l.title),el("small",l.count+" questions"));label.append(input,txt);box.append(label)}
 document.querySelectorAll("[data-preset]").forEach(b=>b.addEventListener("click",()=>{const sets={all:manifest.lectures.map(l=>l.lecture),bits:[1,2,3,4],modules:[5,6,7,8,9],assembly:[10,11,12,13,16],layout:[14,15],cache:[17,18,19],interrupts:[20]};for(const input of box.querySelectorAll("input"))input.checked=sets[b.dataset.preset].includes(+input.value);updateTopics()}));
 ["kind","pool","order"].forEach(id=>$(id).addEventListener("change",updateEligible));$("topic").addEventListener("change",updateEligible);updateTopics();
}
function selectLecture(unit, keepSearch=false){
 for(const input of $("lectures").querySelectorAll("input"))input.checked=unit===null||Number(input.value)===unit;
 $("bank-lecture").value=unit===null?"all":String(unit);
 if(!keepSearch)$("search").value="";
 // The saved quiz is still resumable while settings show the newly selected lecture.
 practiceMode="setup";
 updateTopics();
 switchView();
}
function filters(){return {lectures:[...$("lectures").querySelectorAll("input:checked")].map(x=>+x.value),topic:$("topic").value,kind:$("kind").value,pool:$("pool").value}}
function updateTopics(){
 const prev=$("topic").value,selected=filters().lectures,topics=[...new Set(questions.filter(q=>selected.includes(q.lecture)).map(q=>q.section))];$("topic").replaceChildren(option("All selected topics",""),...topics.map(t=>option(t,t)));if(topics.includes(prev))$("topic").value=prev;updateEligible();window.ExamNavigation.updateOutline()
}
function pool(){return C.eligible(questions,filters(),progress)}
function updateEligible(){const count=pool().length,old=$("count").value,values=[...new Set([10,25,50,100,200,count].filter(n=>n>0&&n<=count))].sort((a,b)=>a-b);$("count").replaceChildren(...values.map(n=>option(n===count?"All "+fmt(n):fmt(n),String(n))));if(values.includes(+old))$("count").value=old;else if(values.includes(25))$("count").value="25";else if(values.length)$("count").value=String(values[0]);$("eligible").textContent=fmt(count)+" eligible questions";$("start").disabled=count===0;setVisible("resume",!!session);$("resume").textContent=session?.finished?"Review saved results":"Resume saved quiz";$("setup-message").textContent=count?"":"Choose more lectures, a different topic or a different question pool."}
function updateProgress(){const records=Object.values(progress),correct=records.filter(p=>p.lastCorrect).length,missed=records.length-correct;$("mastered").textContent=fmt(correct);$("progress-summary").replaceChildren(row("Questions attempted",fmt(records.length)+" / "+fmt(questions.length)),row("Last answered correctly",fmt(correct)),row("Needs another review",fmt(missed)),row("Not yet attempted",fmt(questions.length-records.length)));if(questions.length)updateEligible()}
function studySort(items){const rank=new Map();let i=0;for(const l of manifest.lectures)for(const t of l.topics)rank.set(l.lecture+"|"+t,i++);return items.slice().sort((a,b)=>rank.get(a.lecture+"|"+a.section)-rank.get(b.lecture+"|"+b.section)||a.id.localeCompare(b.id))}
function start(items=null){let selected=items?items.map(id=>map.get(id)).filter(Boolean):pool();if(!selected.length){$("setup-message").textContent="No questions in this selection.";return}if(!items){selected=$("order").value==="random"?C.shuffle(selected):studySort(selected);selected=selected.slice(0,+$("count").value)}session={ids:selected.map(q=>q.id),index:0,responses:{},seed:Math.floor(Math.random()*2147483647)+1,shuffle:$("shuffle").checked,finished:false};practiceMode="quiz";save();renderPractice();renderQuestion(true)}
function renderPractice(){setVisible("setup",practiceMode==="setup");setVisible("quiz",practiceMode==="quiz");setVisible("results",practiceMode==="results");if(practiceMode==="setup")updateEligible();window.ExamNavigation.updateOutline()}
function renderQuestion(focus=false){
 if(!C.sessionValid(session,map)){practiceMode="setup";renderPractice();return}
 questionJump(session);
 const q=map.get(session.ids[session.index]),chosen=session.responses[q.id],answered=Number.isInteger(chosen),done=Object.keys(session.responses).length;
 $("quiz-label").textContent=titleFor(q.lecture)+" · "+q.section+" · "+kindLabels[q.kind];
 $("quiz-position").textContent="Question "+(session.index+1)+" of "+session.ids.length+" · "+done+" answered · "+q.id;
 $("quiz-progress").setAttribute("aria-valuemax",session.ids.length);$("quiz-progress").setAttribute("aria-valuenow",done);$("progress-fill").style.width=(100*done/session.ids.length)+"%";
 $("question").textContent=q.question;const options=$("options");options.replaceChildren();
 C.optionOrder(q.id,session.seed,session.shuffle).forEach((idx,i)=>{const b=el("button",undefined,"option");b.type="button";b.append(el("span",letters[i],"letter"),el("span",q.options[idx],"option-text"));b.disabled=answered;if(answered){if(idx===q.correct)b.classList.add("correct");if(idx===chosen)b.classList.add("selected");if(idx===chosen&&chosen!==q.correct)b.classList.add("incorrect");if(idx===q.correct)b.setAttribute("aria-label",letters[i]+". "+q.options[idx]+" (correct answer)");else if(idx===chosen)b.setAttribute("aria-label",letters[i]+". "+q.options[idx]+" (your incorrect answer)")}b.addEventListener("click",()=>answer(idx));options.append(b)});
 const f=$("feedback");f.hidden=!answered;f.classList.toggle("bad",answered&&chosen!==q.correct);f.replaceChildren();if(answered){const ok=chosen===q.correct;f.append(el("strong",ok?"Correct!":"Not quite."),el("p","Correct answer: "+q.options[q.correct]),el("p",q.explanation),questionSource(q,"source","Source: "))}
 $("prev").disabled=session.index===0;$("next").textContent=session.index===session.ids.length-1?"View results →":answered?"Next →":"Skip / next →";$("hint-text").hidden=true;$("hint").textContent="Show topic hint";if(focus)$("question").focus({preventScroll:true})
}
function answer(index){const id=session.ids[session.index];if(Number.isInteger(session.responses[id]))return;session.responses[id]=index;progress=C.record(progress,id,index===map.get(id).correct);save();updateProgress();renderQuestion();$("next").focus()}
function move(delta){if(!session)return;if(session.index+delta<0)return;if(session.index+delta>=session.ids.length){showResults();return}session.index+=delta;save();renderQuestion(true)}
function showResults(){session.finished=true;practiceMode="results";save();renderPractice();const s=C.summarize(session,map);$("result-title").textContent=s.answered?Math.round(s.correct/s.answered*100)+"% of answered questions correct":"No questions answered";$("result-metrics").replaceChildren(...[["Correct",s.correct],["Answered",s.answered],["Incorrect",s.wrong.length],["Skipped",s.unanswered.length]].map(([name,n])=>{const d=el("div");d.append(el("strong",fmt(n)),el("span",name));return d}));$("result-topics").replaceChildren(...Object.entries(s.topics).map(([k,v])=>row(k,v.correct+" / "+v.answered+" answered ("+v.total+" selected)")));const missed=$("result-missed");missed.replaceChildren();if(!s.wrong.length)missed.append(el("p",s.answered?"No incorrect answers in this session.":"Nothing to review yet.","muted"));for(const id of s.wrong){const q=map.get(id),d=el("details",undefined,"review-item");d.append(el("summary",id+" · "+q.question),el("p","Your answer: "+q.options[session.responses[id]]),el("p","Correct answer: "+q.options[q.correct],"answer-line"),el("p",q.explanation),questionSource(q,"small muted"));missed.append(d)}$("retry").disabled=!s.wrong.length;window.scrollTo({top:0,behavior:"auto"})}
function buildBankFilters(){for(const l of manifest.lectures)$("bank-lecture").append(option(l.title+" ("+l.count+")",String(l.lecture)));if(manifest.lectures.some(l=>l.lecture===requestedUnit))$("bank-lecture").value=String(requestedUnit);["bank-lecture","bank-kind"].forEach(id=>$(id).addEventListener("change",renderBank));$("search").addEventListener("input",renderBank)}
function renderBank(){window.ExamNavigation.updateOutline();const answers=bankMode==="answers",l=$("bank-lecture").value,k=$("bank-kind").value,s=$("search").value.trim().toLowerCase();$("bank-mode").textContent=answers?"SEPARATE ANSWER KEY":"COMPLETE PRACTICE BANK";$("bank-title").textContent=answers?"Answers and explanations":"All multiple-choice questions";$("bank-intro").textContent=answers?"Correct answers, explanations, and source pages. Question IDs match the separate question list.":"Answer-free question list with all four choices. Select a lecture or search a topic, then print or download the selected questions.";bankSelection=studySort(questions.filter(q=>(l==="all"||q.lecture===+l)&&(k==="all"||q.kind===k)&&(!s||(q.id+" "+q.section+" "+q.question).toLowerCase().includes(s))));$("bank-count").textContent=fmt(bankSelection.length)+" of "+fmt(questions.length)+" questions";const frag=document.createDocumentFragment();let last=0;for(const q of bankSelection){if(q.lecture!==last){last=q.lecture;frag.append(el("h2",titleFor(last),"bank-heading"))}const item=el("article",undefined,"bank-question");item.id=q.id;item.append(el("div",q.id+" · "+q.section+" · "+kindLabels[q.kind],"question-id"));if(answers){item.append(el("p",q.question),el("p",letters[q.correct]+". "+q.options[q.correct],"answer-line"),el("p",q.explanation),questionSource(q,"small muted"))}else{item.append(el("p",q.question));const list=el("ol");q.options.forEach(x=>list.append(el("li",x)));item.append(list)}frag.append(item)}if(!bankSelection.length)frag.append(el("p","No matching questions. Try a different search or filter.","panel"));$("bank-list").replaceChildren(frag)}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function bankText(){const answer=bankMode==="answers",header="CSCI 2122 — "+(answer?"Answer key":"Question list")+" — "+bankSelection.length+" questions\n\n";return header+bankSelection.map(q=>q.id+" · "+titleFor(q.lecture)+" · "+q.section+"\n"+q.question+"\n"+(answer?letters[q.correct]+". "+q.options[q.correct]+"\n"+q.explanation+"\nSource: "+q.source:q.options.map((x,i)=>letters[i]+". "+x).join("\n"))).join("\n\n")}
function buildCoverage(){const t=$("coverage-rows"),foot=$("coverage-total"),topics=$("coverage-topics"),tot={recall:0,list:0,application:0};for(const l of manifest.lectures){const tr=el("tr");[l.title,l.pages,l.count,l.kinds.recall,l.kinds.list,l.kinds.application,l.uncovered.join(", ")||"None"].forEach(x=>tr.append(el("td",String(x))));t.append(tr);for(const k in tot)tot[k]+=l.kinds[k];const p=el("section",undefined,"panel");p.append(el("h2",l.title));const source=el("p",undefined,"small muted");source.append(l.sourceUrl?slideLink(l,l.sourceFile):document.createTextNode(l.sourceFile));p.append(source);for(const topic of l.topics){const qs=questions.filter(q=>q.lecture===l.lecture&&q.section===topic),d=el("details",undefined,"topic-audit");d.append(el("summary",topic+" · "+qs.length+" questions"),el("p",qs.map(q=>q.id).join(", "),"small muted"));p.append(d)}p.id="coverage-unit-"+l.lecture;tr.dataset.coverageUnit=String(l.lecture);topics.append(p)}const tr=el("tr");["Total",manifest.totalPages,manifest.expectedCount,tot.recall,tot.list,tot.application,"—"].forEach(x=>tr.append(el("td",String(x))));foot.append(tr);manifest.notes.forEach(n=>$("scope-notes").append(el("li",n)));}
function buildWalkthroughs(){const box=$("walkthrough-cards");for(const l of manifest.lectures){const card=el("article",undefined,"panel lecture-walkthrough");card.id="unit-"+l.lecture;card.append(el("p","SOURCE "+String(l.lecture).padStart(2,"0")+" · "+l.pages+" pages","eyebrow"),el("h2",l.title),el("p",l.count+" MCQs"+(l.workbookPages?" · Workbook pp. "+l.workbookPages:""),"walkthrough-count"));const ul=el("ul");for(const lesson of l.walkthroughs){const li=el("li"),a=el("a",lesson.title);a.href="../systems-lab/index.html#"+encodeURIComponent(lesson.id);li.append(a);ul.append(li)}card.append(ul);if(l.sourceUrl)card.append(slideLink(l,"Open lecture slides (PDF)"));const practice=el("a","Practice this lecture →","primary-link");practice.href="?unit="+l.lecture+"#practice";card.append(practice);const full=el("a","Questions only / print","small");full.href="?unit="+l.lecture+"#questions";card.append(full);box.append(card)}if(manifest.foundations?.length){const f=el("div",undefined,"panel");f.append(el("h2","C foundations and additional walkthroughs"));const ul=el("ul");for(const l of manifest.foundations){const li=el("li"),a=el("a",l.title);a.href="../systems-lab/index.html#"+encodeURIComponent(l.id);li.append(a);ul.append(li)}f.append(ul);$("foundation-card").append(f)}}
function switchView(){if(!manifest||!questions.length)return;const hash=location.hash.slice(1);view=["practice","questions","answers","coverage","walkthroughs"].includes(hash)?hash:"walkthroughs";document.querySelectorAll(".tabs a[data-view]").forEach(a=>{if(a.dataset.view===view)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});setVisible("practice",view==="practice");setVisible("bank",view==="questions"||view==="answers");setVisible("coverage",view==="coverage");setVisible("walkthroughs",view==="walkthroughs");if(view==="practice"){renderPractice();if(practiceMode==="quiz")renderQuestion();else if(practiceMode==="results")showResults()}if(view==="questions"||view==="answers"){bankMode=view;renderBank()}window.ExamNavigation.setView(view)}
document.querySelector(".skip").addEventListener("click",event=>{
 event.preventDefault();
 const main=$("main");
 main.tabIndex=-1;
 main.focus();
});
$("reload").addEventListener("click",()=>location.reload());$("start").addEventListener("click",()=>start());$("resume").addEventListener("click",()=>{if(!session)return;if(session.finished){showResults();return}practiceMode="quiz";renderPractice();renderQuestion(true)});$("leave").addEventListener("click",()=>{practiceMode="setup";renderPractice()});$("prev").addEventListener("click",()=>move(-1));$("next").addEventListener("click",()=>move(1));$("finish").addEventListener("click",showResults);$("hint").addEventListener("click",()=>{const h=$("hint-text"),q=map.get(session.ids[session.index]);h.hidden=!h.hidden;h.textContent="Review the key idea in "+q.section+". Decide which choice fits the contract, behavior, or design goal being tested.";$("hint").textContent=h.hidden?"Show topic hint":"Hide hint"});$("back-setup").addEventListener("click",()=>{practiceMode="setup";renderPractice()});$("retry").addEventListener("click",()=>start(C.summarize(session,map).wrong));$("reset-progress").addEventListener("click",()=>{if(confirm("Reset all saved CSCI 2122 exam progress and the current session on this browser?")){progress={};session=null;practiceMode="setup";save();updateProgress();renderPractice()}});$("print").addEventListener("click",()=>window.print());$("download-text").addEventListener("click",()=>download("CSCI-2122-"+(bankMode==="answers"?"answers":"questions")+".txt",bankText(),"text/plain;charset=utf-8"));$("download-json").addEventListener("click",()=>download("CSCI-2122-all-"+manifest.lectures.length+"-sources.json",JSON.stringify({manifest,questions},null,2),"application/json"));window.addEventListener("hashchange",switchView);load();
})();