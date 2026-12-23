(() => {
  "use strict";
  const A=window.Activities, L=window.Learning, F=window.Foundations, P=window.Projects;
  const $=id=>document.getElementById(id);
  const el=(tag,txt,cls)=>{
    const n=document.createElement(tag);
    if(txt!==undefined)n.textContent=txt;
    if(cls)n.className=cls;
    return n;
  };
  const group=(cls,...items)=>{const node=el("div",undefined,cls);node.append(...items);return node;};
  const line=(...items)=>group("line",...items);
  const stack=(...items)=>group("stack",...items);
  const p=(s,c)=>el("p",s,c);
  const note=s=>p(s,"muted");
  const h=s=>el("h3",s);
  const btn=(label,fn,cls,id)=>{
    const b=el("button",label,cls); b.type="button"; b.onclick=fn;
    if(id)b.id=id;
    return b;
  };
  const label=(text,node)=>{const l=el("label",text);l.append(node);return l;};
  const list=(items,tag="ol")=>{const n=el(tag);items.forEach(s=>n.append(el("li",s)));return n;};
  const details=(title,...nodes)=>{const d=el("details");d.append(el("summary",title),...nodes);return d;};
  function select(items,value,onchange){
    const n=el("select");fill(n,items,value);if(onchange)n.onchange=()=>onchange(n.value);return n;
  }
  function fill(n,items,value){
    n.replaceChildren(...items.map(([key,s])=>new Option(s,key)));
    if(value!==undefined)n.value=value;
  }
  function table(title,headers,rows){
    const n=el("table"),head=el("tr"),body=el("tbody");
    n.append(el("caption",title));
    for(const text of headers){const th=el("th",text);th.scope="col";head.append(th);}
    n.createTHead().append(head);
    for(const row of rows){const tr=el("tr");for(const text of row)tr.append(el("td",text));body.append(tr);}
    n.append(body);
    return group("table-wrap",n);
  }
  function dialog(title,...content){
    $("caption").textContent=title;$("dialog-body").replaceChildren(...content);
    if(!$("modal").open)$("modal").showModal();
    $("caption").focus();$("modal").scrollTop=0;
  }
  $("close").onclick=()=>$("modal").close();
  function say(text){$("live").textContent=text;}
  function warn(msg){$("warnings").textContent=msg;}
  async function copy(text,node){
    try{await navigator.clipboard.writeText(text);say("Copied to the clipboard.");const label=node.textContent;
      node.textContent="Copied";setTimeout(()=>node.textContent=label,1600);
    }catch{const n=el("textarea");n.value=text;dialog("Copy manually",label("Select and copy",n));n.select();}
  }
  function download(name,text){
    const link=el("a");link.href=URL.createObjectURL(text instanceof Blob?text:new Blob([text],{type:"text/plain;charset=utf-8"}));
    link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  }
  const families=[...F.families,...P.families];
  const isProject=id=>P.families.some(x=>x.id===id);
  const family=id=>families.find(f=>f.id===id)||families[0];
  const skill=id=>L.skills.find(s=>s.id===id);
  const faults=f=>[...f.bugs.filter(b=>b.id!=="clean"),{id:"clean",title:"No known defect"}];
  const bugTasks=["debug","repair","integrate"];
  const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const limit=n=>[1,2,3].includes(+n)? +n:1;
  function config(input){
    const f=family(input.family);
    let task=A.get(input.task)?.id || "orient";
    if(["design","integrate"].includes(task)&&!isProject(f.id))task="orient";
    return {v:1,family:f.id,seed:input.seed===undefined?2134:Number(input.seed)>>>0,
      depth:limit(input.depth),size:limit(input.size),
      fault:faults(f).some(b=>b.id===input.fault)||input.fault==="mix"?input.fault:"auto",
      support:["guided","light","solo"].includes(input.support)?input.support:"guided",
      practice:["blocked","mixed","near","far","review"].includes(input.practice)?input.practice:"blocked",task};
  }
  const fromUrl=()=>config(Object.fromEntries(new URLSearchParams(location.search)));
  const url=c=>location.pathname+"?"+new URLSearchParams(c);
  let cfg=fromUrl(),events=L.load(),m,t,f,bug,key,identity,view,file,frame,draft,helped,checked;
  const cache=new Map(),prefix="csci2134.studio.work.v1.";
  function loadDraft(id){
    if(cache.has(id))return cache.get(id);
    const data=Object.create(null);
    try{
      const value=JSON.parse(localStorage.getItem(prefix+id));
      if(value?.v===1&&value.entries&&typeof value.entries==="object"){
        for(const [k,v] of Object.entries(value.entries))
          if(/^[\w.:-]{1,100}$/.test(k)&&typeof v==="string"&&v.length<=150000)data[k]=v;
      }
    }catch{warn("A saved draft was unavailable. Your current work is kept in this tab. Download files before leaving.");}
    cache.set(id,data);return data;
  }
  function save(k,v){
    draft[k]=v;
    try{
      if(v.length>150000)throw new Error();
      localStorage.setItem(prefix+key,JSON.stringify({v:1,entries:draft}));
    }catch{warn("Storage is full or blocked. Download your work before closing this tab.");}
  }
  function record(kind,result="unverified",confidence=null){
    const distance=["near","far"].includes(cfg.practice)?cfg.practice:null;
    events=L.record(events,{skill:t.skill,task:t.id,program:key,kind,result,confidence,distance,
      fingerprint:identity,helped:helped||cfg.fault!=="auto"&&cfg.fault!=="mix"&&t.id==="debug"});
    if(!L.save(events))warn("Progress is only available in this tab. Browser storage could not be updated.");
  }
  function assist(){
    if(!helped){helped=true;record("exposure");}
    if($("support-status"))$("support-status").textContent="Guided attempt · Assistance recorded";
  }
  function generate(cfg){
    const f=family(cfg.family);
    const project=isProject(f.id), faultsHere=faults(f);
    const mix=cfg.fault==="mix"||cfg.fault==="auto"&&bugTasks.includes(cfg.task);
    const index=(Math.imul(cfg.seed^0x758d31,2654435761)>>>0)%faultsHere.length;
    const bug=mix?faultsHere[index].id:cfg.fault==="auto"?"clean":cfg.fault;
    const m=(project?P:F).make({...cfg,bug});
    const t=A.offer(cfg.task,m,cfg.seed);
    const key=[f.id,cfg.seed,bug,cfg.depth,cfg.size].join(":");
    const identity=A.fingerprint(JSON.stringify(t.id==="complete"?[f.id,t.answer]:
      t.id==="recall"?[t.id,t.answer]:[f.id,m.spec,t.call||m.call]));
    return {m,t,key,identity,f,bug,mix,project};
  }
  function setup(next,focus=true,historyMode="pushState"){
    cfg=config(next);
    const current=generate(cfg);
    const {project,mix}=current;
    ({m,t,key,identity,f,bug}=current);
    if(historyMode)history[historyMode](null,"",url(cfg));
    draft=loadDraft(key);
    helped=false;checked=false;frame=0;
    if(draft.sourceSeen && (t.pane==="brief"||t.id==="complete"||t.id==="create"))assist();
    file=t.id==="complete"?m.completion.file:Object.keys(m.files)[0];
    view=t.pane==="worked"?"source":t.pane;
    for(const [id,on] of [["focus",!project],["projects",project]])$(id).setAttribute("aria-pressed",String(on));
    fill($("family"),(project?P:F).families.map(x=>[x.id,x.title]),f.id);
    fill($("activity"),A.steps.filter(x=>project||!["design","integrate"].includes(x.id)).map((x,i)=>[x.id,(i+1)+". "+x.label]),t.id);
    $("title").textContent=m.summary;
    $("spec").textContent=m.spec;
    $("version").textContent="Seed "+cfg.seed+" · "+(mix?"Blind review":cfg.fault==="auto"?"Reference source":"Selected variant");
    if(t.id==="orient")assist();
    renderTask();renderView();
    if(focus)$("title").focus();
  }
  const go=(changes)=>setup({...cfg,...changes});
  const transition=id=>{
    // Keep the blind snapshot after the diagnosis phase, including for subsequent edits.
    const carry=cfg.fault==="auto"&&bugTasks.includes(cfg.task)&&!bugTasks.includes(id);
    const transfer=cfg.fault==="auto"&&!bugTasks.includes(cfg.task)&&bugTasks.includes(id);
    const useProjects=["integrate","design"].includes(id)&&!isProject(f.id);
    const notes={};
    if(transfer){
      for(const k of ["edit.MyTests.java","edges","report.junit","report.plan","report.document"])
        if(draft[k])notes[k]=draft[k];
    }
    go({task:id,...(carry?{fault:"mix"}:{}),...(useProjects?{family:"ledger",fault:"auto"}:{})});
    if(transfer&&!useProjects){
      for(const [k,v] of Object.entries(notes))if(!draft[k])save(k,v);
      $("version").textContent+=" · New review snapshot. Your tests and notes carry over.";
      say("A blind source variant is now under review. Check your saved tests against it.");
    }
  };
  function newCase(mode=cfg.practice,task=cfg.task,base=cfg.family){
    const n=seed(),pool=isProject(base)?P.families:F.families;
    let choice=base;
    if(mode==="far"||mode==="mixed"){
      const all=["integrate","design"].includes(task)?P.families:families;
      const others=(mode==="far"?all:pool).filter(x=>x.id!==base);
      const unseen=others.filter(x=>!events.some(e=>e.program.split(":")[0]===x.id));
      const options=mode==="far"&&unseen.length?unseen:others;
      choice=options[n%options.length].id;
    }
    const next=config({...cfg,seed:n,task,family:choice,practice:mode,fault:base===choice&&base===cfg.family?cfg.fault:"auto",
      support:["near","far","review"].includes(mode)?"solo":cfg.support});
    const recent=new Set(events.slice(-50).map(e=>e.fingerprint));
    // Try to avoid immediate repetition, even when multiple seeds share the same exercise.
    for(let i=0;i<12;i++){
      const candidate=generate(next);
      if(candidate.identity!==identity&&!recent.has(candidate.identity))break;
      next.seed=seed();
    }
    setup(next);
  }
  $("focus").onclick=()=>{if(isProject(f.id))go({family:"arithmetic",fault:"auto",task:"orient"});};
  $("projects").onclick=()=>{if(!isProject(f.id))go({family:"ledger",fault:"auto",task:"orient"});};
  $("family").onchange=()=>go({family:$("family").value,fault:"auto"});
  $("activity").onchange=()=>transition($("activity").value);
  $("fresh").onclick=()=>newCase();
  $("share").onclick=e=>copy(location.href,e.currentTarget);
  window.onpopstate=()=>setup(fromUrl(),true,null);
  function configure(){
    const form=el("form",undefined,"stack");
    const n=el("input");n.type="number";n.required=true;n.min="0";n.max="4294967295";n.value=String(cfg.seed);
    const depth=select([[1,"1"],[2,"2"],[3,"3"]],cfg.depth);
    const size=select([[1,"Small"],[2,"Medium"],[3,"Large"]],cfg.size);
    const fault=select([["auto","Clean until diagnosis or project challenge"],["mix","Blind mix, including correct code"],...faults(f).map(b=>[b.id,b.title])],cfg.fault);
    const support=select([["guided","Guided · cues and criteria"],["light","Light · criteria on demand"],["solo","Independent · ask for help"]],cfg.support);
    const practice=select([["blocked","Stay in this family"],["mixed","Interleave families"],["near","Near transfer · same family"],["far","Far transfer · change domains"],["review","Delayed review · fresh case"]],cfg.practice);
    const submit=btn("Apply configuration",null,"primary");submit.type="submit";
    form.append(p(f.description),group("grid",label("Seed",n),label(isProject(f.id)?"Collaboration depth":"Methods",depth),label("Input scale",size),label("Instructional support",support)),
      label("Source variant",fault),label("New example behaviour",practice),
      note("Pin one source variant for repeated practice. Interleaving can switch families and reset that variant. A named fault makes diagnosis assisted. Changing task in automatic mode can swap the source while keeping its specification and seed."),
      note("Structure describes the code. It cannot predict your effort. Program details show the actual decisions and dependencies for the generated case."),
      line(submit,btn("Restore defaults",()=>{$("modal").close();setup({family:f.id,seed:cfg.seed});})));
    form.onsubmit=e=>{e.preventDefault();$("modal").close();go({depth:depth.value,size:size.value,seed:n.value,fault:fault.value,practice:practice.value,support:support.value});};
    dialog("Configure this family",form);
  }
  $("settings").onclick=configure;
  $("info").onclick=()=>dialog("Program details",p(f.description),table("Structure",["Measure","Value"],Object.entries(m.metrics).filter(([k])=>k!=="observedFrames"||checked).map(([k,v])=>[k.replace(/[A-Z]/g,x=>" "+x.toLowerCase()),v])),
    p("Compare one dimension at a time. Hold the seed and fault fixed. Vary input scale to change the sample data or depth to track calls. Some boundary inputs keep a fixed size. A small method can still demand difficult reasoning about state."),
    note("The cases and trace are models of the generated snapshot. Editing a draft never changes them. Links include the exercise settings only."));

  function listing(code){
    const pre=el("pre",undefined,"listing");pre.tabIndex=0;pre.setAttribute("aria-label","Java source");pre.setAttribute("role","region");
    const rx=/\/\/.*|^\s*\/?\*.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:public|private|protected|final|class|interface|extends|implements|for|if|else|do|while|int|boolean|long|char|String|void|return|new|throw|throws|static|this|super|try|catch|import|break|continue|switch|case|default|abstract|double)\b|\b(?:true|false|null|\d+)\b|\b[A-Z]\w*\b/g;
    code.trimEnd().split("\n").forEach((s,i)=>{
      const r=el("span",undefined,"row"), num=el("span",i+1,"num");num.setAttribute("aria-hidden","true");r.append(num);
      let end=0;
      for(const match of s.matchAll(rx)){
        const v=match[0];r.append(s.slice(end,match.index),el("span",v,/^\s*[/*]/.test(v)?"com":/^['"]/.test(v)?"str":/^(true|false|null|\d+)/.test(v)?"lit":/^[A-Z]/.test(v)?"type":"kw"));end=match.index+v.length;
      }
      r.append(s.slice(end)+"\n");pre.append(r);
    });return pre;
  }
  const files=()=>t.id==="complete"?{...m.reference,[m.completion.file]:m.reference[m.completion.file].replace(m.completion.before,"▢")}:m.files;
  function filePicker(names,active,choose){
    return group("line files",...names.map(name=>{
      const b=btn(name,()=>choose(name));b.setAttribute("aria-pressed",String(active===name));return b;
    }));
  }
  function source(){
    if(t.id!=="complete"&&!draft.sourceSeen)save("sourceSeen","yes");
    const fs=files();if(!Object.hasOwn(fs,file))file=Object.keys(fs)[0];
    const bar=filePicker(Object.keys(fs),file,name=>{file=name;renderView("file");});
    bar.append(btn("Copy",e=>copy(fs[file],e.currentTarget)));
    return group("",bar,listing(fs[file]));
  }
  function api(){
    const first=Object.entries(m.reference)[0];
    const signature=first[1].match(/public static [^\n{]+\([^)]*\)[^{\n]*/)?.[0]||m.call;
    return {name:first[0],signature:signature.trim()};
  }
  function brief(){
    const x=api();
    const display=x.signature;
    return group("pad stack",h("Public entry point"),note(x.name),el("pre",display,"sample"),
      p("Derive the outcome from the brief. Write down a small input and a case that sits exactly on a boundary."),
      note("Inspecting the implementation before submitting a black-box answer counts as help."));
  }
  function trace(){
    const r=m.trace[frame],state=Object.entries(r.vars);
    const root=group("pad stack",h("Execution trace"),el("pre",m.call,"call"));
    const prev=btn("Previous",()=>move(-1)),next=btn("Next step",()=>move(1),"primary");
    const count=el("span",(frame+1)+" / "+m.trace.length);prev.disabled=frame===0;next.disabled=frame===m.trace.length-1;
    const range=el("input");range.type="range";range.min=0;range.max=m.trace.length-1;range.value=frame;
    range.setAttribute("aria-label","Execution step");range.oninput=()=>{frame=Number(range.value);renderView("range");};
    function move(n){frame+=n;renderView("range");}
    root.append(line(prev,count,next,range),p(r.step,"tip"),h("Active calls"),list(r.stack),
      table("State after this step",["Name","Value"],state.map(([k,v])=>[k,typeof v==="object"?JSON.stringify(v):String(v)])));
    if(state.some(([k])=>k==="owner")&&r.vars.counter)root.append(
      h("Object identity"),group("diagram",el("span","owner → "+r.vars.owner,"box"),el("span","counter → "+r.vars.counter,"box")),
      p(r.vars.owner===r.vars.counter?"Both references reach the same wallet.":"These references reach different wallets."));
    root.append(note("Model of the supplied files. Library internals are omitted."));
    return root;
  }
  function cases(){
    const root=group("pad stack",h("Modelled test outcomes"),note("Compared with the brief. These are predictions for the supplied Java, independent of your edits. Inspect any test file separately for a mistaken expectation."));
    for(const c of m.cases){
      const d=details((c.expected===c.actual?"Agrees · ":"Differs · ")+c.call,
        p("Required "+c.expected+"  ·  Observed in the model "+c.actual),note(c.why));
      d.open=c.expected!==c.actual;
      root.append(d);
    }
    root.append(details("Example JUnit 5 suite",listing(m.junit),btn("Copy suite",e=>copy(m.junit,e.currentTarget))));
    return root;
  }
  function feedbackCode(){
    const root=group("pad stack",h("One reference solution"),p(m.diagnosis.cause),p(m.diagnosis.fix),
      note("Other designs can satisfy the same contract. Compare outcomes and exceptions on the same inputs."));
    for(const [name,code] of Object.entries(m.reference)){
      const d=details(name,listing(code),btn("Copy "+name,e=>copy(code,e.currentTarget)));
      d.open=m.files[name]!==code||name===m.completion.file;
      root.append(d);
    }
    return root;
  }
  const starter="import org.junit.jupiter.api.Test;\nimport static org.junit.jupiter.api.Assertions.*;\n\nclass MyTests {\n    @Test\n    void boundary() throws Exception {\n        fail(\"Replace this placeholder with a boundary assertion.\");\n    }\n}\n";
  const extraNames=()=>Object.keys(draft).filter(k=>/^extra\.[A-Z][A-Za-z0-9_]{0,48}\.java$/.test(k)).map(k=>k.slice(6)).filter(k=>!Object.hasOwn(m.files,k)&&k!=="MyTests.java");
  function originals(){
    const extra=Object.fromEntries(extraNames().map(n=>[n,"class "+n.slice(0,-5)+" {\n    // Define this collaborator\n}\n"]));
    if(t.id==="create"){
      const x=api();
      const imports=Object.values(m.reference)[0].match(/^import .+;$/gm)||[];
      return {...extra,[x.name]:imports.join("\n")+"\npublic final class "+x.name.slice(0,-5)+" {\n    "+x.signature+" {\n        // Implement the contract\n    }\n}\n","MyTests.java":starter};
    }
    return {...m.files,...extra,"MyTests.java":starter};
  }
  const workKey=name=>(t.id==="create"?"own.":"edit.")+name;
  function editor(){
    const fs=originals(),names=Object.keys(fs);
    const current=workKey("current."+t.id);
    let name=names.includes(draft[current])?draft[current]:t.id==="junit"?"MyTests.java":names[0];
    if(t.id!=="create"&&name!=="MyTests.java"){
      if(!draft.sourceSeen)save("sourceSeen","yes");
      if(t.id==="junit")assist();
    }
    const area=el("textarea",undefined,"editor");area.spellcheck=false;area.autocapitalize="off";
    area.value=draft[workKey(name)]??fs[name];
    area.oninput=()=>save(workKey(name),area.value);
    const nav=filePicker(names,name,n=>{save(current,n);renderView("editor");});
    const addFile=btn("Add class",()=>{
      const input=el("input");input.placeholder="Observer";input.maxLength=49;const error=p("");error.role="alert";
      dialog("Add a collaborator",label("Java class name",input),note("Use an uppercase letter followed by letters, digits or underscores."),
        btn("Create file",()=>{
          const value=input.value.trim(),filename=value+".java";
          if(!/^[A-Z][A-Za-z0-9_]{0,48}$/.test(value)||Object.hasOwn(fs,filename)||Object.hasOwn(m.files,filename)){
            error.textContent="Use a new class name such as AuditLog.";return;
          }
          save("extra."+filename,"yes");save(current,filename);
          $("modal").close();renderView("editor");
        },"primary"),error);input.focus();
    });
    const archive=btn("Download project",()=>{
      const files=Object.fromEntries(Object.entries(fs).map(([n,s])=>[n,draft[workKey(n)]??s]));
      const notes=["Java Learning Studio",location.href,m.summary,m.spec,t.request||"",
        "Review the source and tests before running locally. Open pom.xml as a Maven project with JDK 21 and use mvn test.",
        "The MyTests starter deliberately fails until replaced with a real assertion. Some exercises intentionally include defective tests or code.",
        "Compare results before and after each change. Record remaining failures and assumptions."];
      for(const [k,v] of Object.entries(draft))if(/^(report\.|why\.|edges$)/.test(k))notes.push(k,v);
      download("java-studio-"+f.id+"-"+cfg.seed+".zip",StudioArchive.project(files,notes.join("\n\n")));
    },"primary","archive");
    const tools=line(archive,addFile,btn("Copy file",e=>copy(area.value,e.currentTarget)),
      btn("Download file",()=>download(name,area.value)),
      btn("Reset file",()=>dialog("Reset "+name+"?",p("This replaces this draft with its starting text. Other files are preserved."),
        btn("Reset this file",()=>{save(workKey(name),fs[name]);$("modal").close();renderView("editor");},"primary"))));
    return group("",nav,group("pad stack",note("Drafts save in this browser. The studio does not compile or run your edits."),label("Editing "+name,area),tools,
      details("Verify in a Java project",list(["Download the project ZIP and extract it. Open pom.xml as a Maven project with JDK 21. Add assertions to MyTests.java. Use a name ending in Test or Tests for additional test classes.",
        "Review the files before running them. Use a temporary folder for file tests. Replace the deliberate placeholder failure, then run mvn test and record the first failure. A test without assertions can pass without checking anything.",
        "Make one change and rerun the entire suite. Record both outputs in your report, including any failing tests."]),
        p("Use the Cases tab to compare your predictions with the supplied version. Your draft needs its own test run."))));
  }
  function diagram(){
    const relations=m.relations||[];
    const names=[...new Set([...relations.flatMap(e=>[e.from,e.to]),...extraNames().map(n=>n.slice(0,-5))])];
    const kinds=["uses","references","creates","extends","implements","notifies","closes"];
    const edges=(draft.edges||"").split("\n").filter(Boolean).map(row=>row.split("|"))
      .filter(([a,k,b])=>names.includes(a)&&names.includes(b)&&kinds.includes(k)).slice(0,40);
    const pick=items=>select(items.map(x=>[x,x]));
    const from=pick(names),to=pick(names),kind=pick(kinds);to.selectedIndex=1;
    function commit(){save("edges",edges.map(e=>e.join("|")).join("\n"));renderView("diagram");}
    const add=btn("Add relationship",()=>{
      if(edges.length>=40||from.value===to.value||edges.some(e=>e.join("|")===[from.value,kind.value,to.value].join("|"))){
        result.textContent="Choose a new relationship between distinct classes. The diagram holds up to 40 links.";return;
      }
      edges.push([from.value,kind.value,to.value]);commit();
    });
    const result=p("");result.role="status";
    const root=group("pad stack",h("Class relationships"),note("Select the client or subtype first. A solid triangle points to a superclass. A dashed realisation points to an interface."),
      line(label("From",from),label("Role",kind),label("To",to),add),result);
    const link=([a,k,b])=>group("diagram",el("span",a,"box"),el("span",k+" "+(k==="extends"?"──▷":k==="implements"?"┄┄▷":"→")),el("span",b,"box"));
    edges.forEach((edge,i)=>{const row=link(edge);const remove=btn("Remove",()=>{edges.splice(i,1);commit();});remove.setAttribute("aria-label","Remove "+edge.join(" "));row.append(remove);root.append(row);});
    root.append(btn("Compare with a model",()=>{
      assist();
      const missing=relations.filter(r=>!edges.some(([a,k,b])=>a===r.from&&b===r.to&&k===r.kind));
      dialog("One dependency view",p(m.design),note(missing.length+" model links differ or are absent. Explain alternative abstractions before revising."),
        ...relations.map(e=>link([e.from,e.kind,e.to])));
    }));return root;
  }
  const paneTitles={brief:"API",source:"Source",trace:"Trace",cases:"Cases",edit:"Edit",diagram:"UML",answer:"Solution"};
  function showPane(id,focus=true){
    if(["trace","cases","answer"].includes(id)||(["brief"].includes(t.pane)||["create","complete","junit"].includes(t.id))&&
      (id==="source"&&t.id!=="complete"||id==="edit"&&t.id!=="create"&&t.id!=="junit"))assist();
    view=id;renderView(focus?"tab":null);
  }
  function renderView(focus){
    const tabs=$("tabs");tabs.replaceChildren();
    for(const [id,title] of Object.entries(paneTitles)){
      if(id==="diagram"&&!m.relations||id==="answer"&&!checked)continue;
      const b=btn(title,()=>showPane(id));b.setAttribute("aria-pressed",String(id===view));
      if(id===view)b.id="active-tab";tabs.append(b);
    }
    const v=$("view");v.replaceChildren(({brief,source,trace,cases,edit:editor,diagram,answer:feedbackCode})[view]());
    const target=focus==="tab"?$("active-tab"):focus==="file"?v.querySelector('[aria-pressed="true"]'):
      focus==="range"?v.querySelector('input[type="range"]'):focus==="editor"?v.querySelector("textarea"):focus==="diagram"?v.querySelector("select"):null;
    if(target)target.focus({preventScroll:focus==="range"});
    if(focus==="range")say((frame+1)+" of "+m.trace.length+". "+m.trace[frame].step);
    if(focus==="tab"&&window.innerWidth<=920)$("program").scrollIntoView({block:"start"});
  }

  function writeField(name,caption,rows=3){
    const a=el("textarea");a.rows=rows;a.value=draft[name]||"";a.oninput=()=>save(name,a.value);
    return label(caption,a);
  }
  function nextActivity(){
    const next=A.steps[A.steps.findIndex(x=>x.id===t.id)+1];
    return next?btn("Next · "+next.label,()=>transition(next.id),"primary","next"):btn("New project challenge",()=>newCase("far","integrate"),"primary","next");
  }
  function evidence(){
    const parts=[m.summary,m.spec,"Program "+key,"Exercise "+location.href,""];
    for(const [k,value] of Object.entries(draft))if(!k.endsWith(".current"))parts.push(k,value,"");
    for(const name of Object.keys(originals()))if(draft[workKey(name)]===undefined)parts.push(name,originals()[name],"");
    download("studio-"+key.replaceAll(":","-")+".txt",parts.join("\n"));
  }
  function rubric(sk){
    const ticks=group("stack");
    [...sk.rubric,...(t.request?m.change.rubric:[])].forEach((text,i)=>{
      const input=el("input");input.type="checkbox";
      const k=t.id+".item"+i;input.checked=draft[k]==="yes";
      input.onchange=()=>save(k,input.checked?"yes":"no");
      const l=el("label");l.append(input,text);ticks.append(l);
    });
    return ticks;
  }
  function worked(){
    const panel=$("task");
    panel.append(list(m.plan),el("pre",m.call,"call"),p("Required result · "+m.expected,"tip"));
    if(bug!=="clean")panel.append(note("The supplied source may differ. Compare its steps with the requirement before changing it."));
    panel.append(line(btn("Step through",()=>showPane("trace"),"","trace-step"),nextActivity()),
      btn("Predict on a fresh example",()=>newCase("blocked","predict"),"link","fresh-predict"));
  }
  function reviewProduct(sk){
    const notes={
      plan:"Proposed algorithm and example",document:"Your Javadoc",design:"Responsibilities, visibility and the design trade-off",
      refactor:"What stayed the same? Cite tests before and after.",
      junit:"Which partitions and branches did you cover? Record actual JUnit results.",
      repair:"Symptom, cause, counterexample, change and regression results",
      integrate:"Change report with tests, responsibilities, trade-offs and remaining risk"
    };
    const panel=$("task"),feedback=stack();
    const answer=writeField("report."+t.id,notes[t.id]||"Plan, decisions and evidence from your tests",5);
    const initial=Object.fromEntries(Object.keys(originals()).map(n=>[n,draft[workKey(n)]]));
    const model=btn("Review my draft",()=>{
      const written=answer.querySelector("textarea").value.trim();
      const changed=t.pane==="edit"&&Object.entries(originals()).some(([n,s])=>draft[workKey(n)]?.trim()&&draft[workKey(n)]!==s&&draft[workKey(n)]!==initial[n]);
      if(!written&&!changed&&!(t.id==="design"&&draft.edges)){
        feedback.replaceChildren(p("Add a draft or notes before reviewing. You can also open the example for guidance.","tip"));return;
      }
      record("production");checked=true;renderView();
      feedback.replaceChildren(h("Draft saved for review"),p("Compare your work with the criteria. A checked box is a self-report. A reviewer or a local test run must verify the result."),
        rubric(sk),p(sk.transfer),line(btn("Download report",evidence),nextActivity()));
      feedback.tabIndex=-1;feedback.focus();
    },"primary","review");
    panel.append(answer,line(model,btn("See example",()=>reveal(feedback,true),"","reveal")),feedback);
  }
  function reveal(feedback,recordHelp){
    if(recordHelp)assist();
    checked=true;
    const nodes=[];
    if(t.id==="debug")nodes.push(h(m.diagnosis.kind),p(m.diagnosis.cause),p(m.diagnosis.fix));
    else if(t.answer!==undefined)nodes.push(h("Example answer"),el("pre",String(t.answer),"sample"),p(t.why));
    else {
      nodes.push(h("Review the starting point"));
      if(t.id==="plan")nodes.push(list(m.plan));
      if(t.id==="document"){
        const src=Object.values(m.reference)[0],doc=src.match(/\/\*\*[\s\S]*?\*\//)?.[0];
        nodes.push(el("pre",doc||m.spec,"sample"),p("Check every parameter and failure mode. A short comment in a project may still need tags."));
      }
      if(t.id==="repair")nodes.push(p(m.diagnosis.cause),p(m.diagnosis.fix));
      if(["refactor","design","integrate"].includes(t.id)){
        nodes.push(p(m.design||"Name a stable public entry point. Extract a private calculation only if it separates a meaningful rule. Rename that helper and rerun exactly the same public tests."),
          p("Try a second implementation. A test that imports a helper now fails to compile after a rename, even if the public result is identical. A private method is not inherited. An overridable method is a promise to subclasses."));
      }
      if(t.request)nodes.push(h("Check the new rule"),list(m.change.rubric));
      nodes.push(note("The reference solves the original brief. Your change request can have several valid designs."));
    }
    const target=t.id==="junit"?"cases":"answer";
    nodes.push(line(btn(t.id==="junit"?"See JUnit suite":"Compare source",()=>showPane(target)),nextActivity()));
    feedback.replaceChildren(...nodes);feedback.className="stack diagnostic";feedback.tabIndex=-1;
    renderView();feedback.focus();
  }
  function suiteCard(){
    const data=A.matrix(m,isProject(f.id)?P:F,cfg,f);
    const form=el("form",undefined,"stack");
    const inputs=data.rows.map((row,i)=>{
      const input=el("input");input.value=draft["probe."+i]||"";input.autocomplete="off";
      input.oninput=()=>save("probe."+i,input.value);
      const l=label(row.call,input);l.className="call";
      form.append(l);return input;
    });
    const feedback=stack();feedback.setAttribute("role","status");feedback.tabIndex=-1;
    const confidence=select([["","Choose confidence"],["guess","Guessing"],["unsure","Unsure"],["sure","Confident"]]);
    confidence.required=true;confidence.id="confidence";
    const check=btn("Evaluate suite",null,"primary","check");check.type="submit";
    form.append(label("How sure are you?",confidence),line(check,btn("Give a counterexample",()=>{
      assist();
      const row=data.rows.slice().sort((a,b)=>b.kills.length-a.kills.length)[0];
      feedback.replaceChildren(p(row.call+" should give "+row.expected+". "+row.why,"tip"));feedback.focus();
    })));
    form.onsubmit=e=>{
      e.preventDefault();
      const test=A.challenge(data,inputs.map(n=>n.value));
      if(!test.used.length){feedback.replaceChildren(p("Enter a prediction for at least one call."));feedback.focus();return;}
      record(t.kind,test.pass?"pass":"miss",confidence.value);
      checked=true;helped=true;
      feedback.className="stack diagnostic"+(test.pass?"":" miss");
      feedback.replaceChildren(h((data.targets.length-test.missed.length)+" of "+data.targets.length+" faults detected"),
        note("Simulated against one change at a time. Incorrect expectations cannot detect a fault."));
      test.incorrect.forEach(r=>feedback.append(p(r.call+" should give "+r.expected+". "+r.why)));
      test.missed.forEach(b=>feedback.append(p("Survived · "+b.title+". Try a case that separates this behaviour from the rule.")));
      if(!test.rejected)feedback.append(p("Include an invalid input and its required exception."));
      if(test.pass)feedback.append(p("All selected outcomes are correct. Could you remove a call without losing a detection?"),nextActivity());
      renderView();feedback.focus();
    };
    $("task").append(note("Use a value or exception class name. The model compares your expectations with "+data.targets.length+" different single faults."),form,feedback);
  }
  function answerCard(){
    const panel=$("task"),form=el("form",undefined,"stack"),feedback=stack();
    const debug=t.id==="debug";
    const input=debug?select([["","Choose a diagnosis"],...faults(f).map(b=>[b.id,b.title])]):el("input");
    input.id="response";input.required=true;input.autocomplete="off";input.spellcheck=false;
    input.value=draft["response."+t.id]||"";
    input.oninput=()=>save("response."+t.id,input.value);
    const confidence=select([["","Choose confidence"],["guess","Guessing"],["unsure","Unsure"],["sure","Confident"]]);
    confidence.required=true;confidence.id="confidence";
    const why=writeField("why."+t.id,debug?"Observation, competing causes and a distinguishing input":"What step or rule supports your answer?",3);
    if(debug){why.querySelector("textarea").required=true;form.append(why);}
    form.append(label(debug?"Diagnosis":t.id==="complete"?"Your Java fragment":t.id==="investigate"?"Maximum stack depth":"Your prediction",input));
    if(!debug)form.append(details("Explain your reasoning",why));
    form.append(label("Before checking, how sure are you?",confidence));
    const check=btn("Check answer",null,"primary","check");check.type="submit";
    form.append(line(check,btn("Show answer",()=>reveal(feedback,true),"","reveal")));
    feedback.setAttribute("role","status");
    form.onsubmit=e=>{
      e.preventDefault();
      if(!input.value.trim()||debug&&!why.querySelector("textarea").value.trim()){input.focus();return;}
      const result=A.grade(t,input.value,bug);
      const before=L.summary(events,t.skill);
      record(t.kind,result,confidence.value);
      const after=L.summary(events,t.skill);
      const verified=after.independent>before.independent;
      const rejected=result==="miss",unknown=result==="unverified";
      feedback.className="stack diagnostic"+(rejected?" miss":"");feedback.tabIndex=-1;
      if(rejected){
        feedback.replaceChildren(h("Check one assumption"),p(A.remediate(t,m,input.value,bug)),
          note(confidence.value==="sure"?"You were confident. Write down the assumption and test its opposite.":"Retry after tracing a smaller input."),
          line(btn("Try again",()=>input.focus()),btn("Inspect steps",()=>showPane("trace"))));
      }else if(unknown){
        feedback.replaceChildren(h("Needs review"),p("This fragment is outside the verified examples. It may be valid. Compare behaviour on the boundary cases and run your version locally."),
          btn("Compare a valid fragment",()=>reveal(feedback,true)),nextActivity());
      }else{
        feedback.replaceChildren(h("Correct"),p(t.why),note(verified?"First independent success on this case.":debug?"Diagnosis recognised. Explain the fix in the repair activity.":"Practice recorded. Only a fresh, unassisted first answer counts as independent."),
          line(nextActivity(),btn("Another like this",()=>newCase("blocked"))));
      }
      checked=true;helped=true;renderView();feedback.focus();
    };
    panel.append(form,feedback);
  }
  function accessExample(){
    assist();
    const demo=window.AccessExample;
    const output=stack();
    function state(i){
      const [title,answer]=demo.scenarios[i];
      const inspect=btn("Check my prediction",()=>{
        result.textContent=answer;
        if(i<2)output.append(btn(demo.scenarios[i+1][0],()=>state(i+1),"primary"));
        inspect.disabled=true;
      });
      const result=p("");result.setAttribute("role","status");
      output.replaceChildren(h(title),listing(demo.source(i)),
        p("A separate test class expects 10 from "+demo.calls[0]+" and 90 from "+demo.calls[1]+". Which test fails? Does it compile?"),
        writeField("access."+i,"My prediction",2),inspect,result);
      if(i===2)output.append(p("Use public for behaviour a client needs. A private method is not inherited. Make an extension point protected only when subclasses need a supported contract. A public interface method must remain public when implemented."),
        p("Now test the public entry point of your own example. Identify one internal detail you could change without editing that test."));
      $("modal").scrollTop=0;$("caption").focus();
    }
    dialog("Why hide a helper?",p("A checkout takes 10% off a nonnegative whole number of cents. Round the discount down."),output,
      note("These are fixed, JVM-checked examples. Your prediction is for self-review."));
    state(0);
  }
  function renderTask(){
    const s=skill(t.skill),panel=$("task");panel.replaceChildren();
    const title=el("h2",t.title);title.id="prompt";
    panel.append(p(s.title,"over"),title,p(t.prompt));
    if(t.request)panel.append(p(t.request,"tip"));
    if(["design","refactor","junit"].includes(t.id))panel.append(btn("Try it · Why hide a helper?",accessExample,"link","access"));
    if(["design","refactor","integrate"].includes(t.id)){
      const tips=details("Design questions for this project",p(m.design||"Separate a calculation from its validation only when it makes the rule easier to change."),
        list(["Single responsibility. Which change would force this class to change for an unrelated reason?",
          "Open/closed. Could another implementation add a policy without changing the caller?",
          "Liskov substitution. Could a subclass reject a call its parent accepts?",
          "Interface segregation. Does every client need every operation it can see?",
          "Dependency inversion. Could an interface let you test an event without a live display?"]));
      tips.ontoggle=()=>{if(tips.open)assist();};panel.append(tips);
    }
    if(t.call)panel.append(el("pre",t.call,"call"));
    const jump=el("a","Go to workspace","jump");jump.href="#program";panel.append(jump);
    if(t.id==="orient"){worked();return;}
    if(cfg.support==="guided"&&t.kind==="production")panel.append(p(s.hint,"tip"));
    const help=details("Hint",p(t.id==="debug"?m.diagnosis.hint:s.hint));
    help.ontoggle=()=>{if(help.open)assist();};
    const criteria=details("Success criteria",p(s.outcome),list(s.rubric,"ul"));
    const status=note("");status.id="support-status";
    status.textContent=events.some(e=>e.fingerprint===identity||e.program.split(":").slice(0,2).join(":")===f.id+":"+cfg.seed)?"Familiar example · Use New example for a fresh attempt.":cfg.support==="solo"?"Independent mode · Help is available on request.":"Hints, cases and traces count as assistance.";
    if(t.id==="probe")suiteCard();else if(t.kind==="production")reviewProduct(s);else answerCard();
    if(cfg.support==="guided"&&t.kind==="production")criteria.open=true;
    if(cfg.support==="solo")panel.append(details("Request support",help,criteria),status);
    else panel.append(line(help,criteria),status);
  }

  const entry={read:"plan",trace:"predict",contracts:"contract",test:"test",guard:"guard",build:"complete",design:"design",refactor:"refactor",debug:"debug",integrate:"integrate"};
  function onPath(id,mode="blocked",which=entry[id]){
    $("modal").close();
    const seenPrograms=new Set(),seenItems=new Set();
    let last;
    for(const e of events){
      const caseId=e.program.split(":").slice(0,2).join(":");
      if(e.skill===id&&e.result==="pass"&&!e.helped&&e.kind!=="recognition"&&e.confidence!=="guess"&&!seenPrograms.has(caseId)&&!seenItems.has(e.fingerprint))last=e;
      seenPrograms.add(caseId);if(e.fingerprint)seenItems.add(e.fingerprint);
    }
    const recent=last?.program.split(":")[0];
    let base=recent&&families.some(f=>f.id===recent)?recent:cfg.family;
    if(["design","integrate"].includes(id)&&!isProject(base))base="ledger";
    newCase(mode,which,base);
  }
  function path(progress){
    const recommendation=L.recommend(events);
    const active=skill(recommendation.skill);
    const plan=[h("Suggested next step · "+active.title),p(events.length?recommendation.reason:"Start with one worked method. Predict a result on a fresh input, then compare with a trace."),
      btn(events.length?"Try recommended activity":"Open worked example",()=>onPath(active.id,["transfer","review"].includes(recommendation.task)?recommendation.task==="review"?"review":L.summary(events,active.id).near?"far":"near":"blocked",events.length?entry[active.id]:"orient"),"primary"),
      note("Each outcome has a practice path. You can skip ahead. A review is due after 1, 3, 7 or 14 days depending on past practice.")];
    if(progress)plan.push(p("Only a new, unaided first response can count independently. Recognition and self-reviewed work are listed separately. Transfer here measures success on a different generated case or family. It cannot establish real-world competence."));
    L.skills.forEach((s,i)=>{
      const a=L.summary(events,s.id),d=details((i+1)+". "+s.title+(progress?" · "+a.independent+"/"+a.independentAttempts+" independent":""),
        p(s.outcome),p("Builds on "+(s.prereqs.map(id=>skill(id).title).join(", ")||"no prior skills")+".","muted"),
        p(s.hint,"tip"),list(s.rubric,"ul"),p(s.transfer));
      d.className="skill";
      if(progress){
        const fmt=k=>a[k]+" / "+a[k+"Attempts"];
        d.append(table("Evidence from this browser",["Evidence","Count"],[
          ["Exposures",a.exposure],["Recognition attempts",a.recognition],["Assisted attempts",a.assisted],
          ["Independent correct / tried",fmt("independent")],["Independent recall",a.recall],["Independent application",a.application],
          ["Same family transfer",fmt("near")],["New family transfer",fmt("far")],["After a delay",fmt("retention")],
          ["Drafts for review",a.unverified],["Confident errors / confident answers",a.overconfident+" / "+a.confidentAttempts]
        ]),p(a.reason),note(a.due?"Review due "+new Date(a.due).toLocaleString():"No review scheduled yet."));
      }
      const activities=line();
      for(const item of A.steps.filter(t=>t.skill===s.id))activities.append(btn(item.label,()=>onPath(s.id,"blocked",item.id)));
      d.append(activities);
      if(progress)d.append(line(btn("Same family",()=>onPath(s.id,"near")),btn("New context",()=>onPath(s.id,"far")),btn("Review",()=>onPath(s.id,"review"))));
      plan.push(d);
    });
    if(progress){
      const records=stack();
      for(const e of events.slice(-15).reverse()){
        const [family,seed,bug,depth,size]=e.program.split(":");
        if(!A.get(e.task)||!families.some(f=>f.id===family))continue;
        const b=btn(A.get(e.task).label+" · "+family+" #"+seed,()=>{
          $("modal").close();go({family,seed,fault:bug,depth,size,task:e.task});
        },"link");
        records.append(line(b,note(e.kind+" · "+e.result+(e.helped?" · guided":""))));
      }
      plan.push(details("Recent activities",events.length?records:note("Nothing recorded yet.")),
        note("Your work is stored locally. Shared links omit your drafts and history. Other users of this browser profile may see your saved work."),
        line(btn("Download learning history",()=>download("java-studio-history.json",JSON.stringify({version:2,events},null,2))),
          btn("Clear local studio data",()=>dialog("Delete studio history and drafts?",p("This removes saved work for this studio on this browser. Download any work you need first."),
          btn("Delete my studio data",()=>{
            try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k);
              if(!L.clear())throw new Error();
              cache.clear();events=[];$("modal").close();setup(cfg,true,"replaceState");
            }catch{warn("Unable to remove all browser data. Check storage permissions.");$("modal").close();}
          })))));
    }
    dialog(progress?"My progress":"Learning path",...plan);
  }
  $("progress").onclick=()=>path(true);
  $("path").onclick=()=>path(false);
  setup(cfg,false,"replaceState");
})();
