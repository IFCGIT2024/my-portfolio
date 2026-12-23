// node tests/studio-projects.cjs  (Java 17+ with jdk.compiler)
// --model-only runs properties, with no claim that a JVM was used.
"use strict";
const P=require("../docs/projects/fall-2026/studio/projects.js");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {execFileSync}=require("node:child_process");

// Read parameters from the visible requirements, independently of the renderer,
// compute outcomes with separate algorithms and check the short example traces.
function oracle(id,{call},spec) {
  const list=call.slice(call.indexOf("(")+1,-1);
  const values=list ? list.split(", ").map(Number):[];
  if (id==="ledger") {
    const cap=+spec.match(/through (\d+)/)[1];
    let room=cap-values[0];
    if (room<0 || values.some(v=>v<0)) return "IllegalArgumentException";
    for (const n of values.slice(1)) room=n>room ? 0 : room-n;
    return String(cap-room);
  }
  if (id==="dispatch") {
    const bonus=+spec.match(/plus (\d+) bonus/)[1];
    const threshold=+(spec.match(/at least (\d+)/)||spec.match(/above (\d+) qualify/))[1];
    let result=0;
    for (const n of values) {
      if (n<0||n>100) return "IllegalArgumentException";
      result+=n;
      if (n>threshold-1) result+=bonus;
    }
    return String(result);
  }
  const threshold=+spec.match(/at least (\d+)/)[1];
  let count=0;
  for (const raw of JSON.parse(call.split("UTF-8 text ")[1]).split("\n")) {
    if (!raw.trim()) continue;
    const n=Number(raw);
    if (n!==(n|0)) return "IOException";
    if (n>threshold-1) count++;
  }
  return String(count);
}
function runProperties() {
  let variants=0, examples=0;
  for (const {id:family,bugs} of P.families) {
    for (let seed=0;seed<150;seed++) for (let depth=1;depth<=3;depth++) for (let size=1;size<=3;size++) {
      const options={family,seed,depth,size};
      const clean=P.make({...options,bug:"clean"});
      for (const {id:bug} of bugs) {
        const p=P.make({...options,bug});
        const {file,before,answer}=p.completion;
        assert.equal(p.reference[file].split(before).length,2);
        assert.equal(answer,before);
        if (!seed) assert.deepEqual(P.make({...options,bug}),p);
        assert.equal(String(p.trace.at(-1).vars.result),p.actual);
        assert.ok(p.trace.every(t=>t.stack.length && Object.keys(t.vars).length));
        assert.ok(p.diagnosis.cause && p.diagnosis.fix && p.diagnosis.hint);
        assert.ok(!JSON.stringify(p).includes("undefined"));
        const operational=!["docs","test","ambiguous","clean"].includes(bug);
        assert.equal(p.actual!==p.expected,operational);
        assert.ok(p.cases.some(t=>t.actual===t.expected));
        if (!operational) assert.ok(p.cases.every(t=>t.actual===t.expected));
        if (bug==="ambiguous") assert.notEqual(p.spec,clean.spec);
        if (bug==="test") {
          const test=Object.keys(p.files).find(s=>s.endsWith("Test.java"));
          assert.equal(p.reference[test],p.junit);
          assert.equal(p.files[test],p.junit.replace("assertEquals("+p.expected+",","assertEquals("+(Number(p.expected)+1)+","));
        }
        if (bug==="docs") {
          assert.notDeepEqual(p.files,p.reference);
          for (const [k,v] of Object.entries(p.files)) {
            const strip=t=>t.replace(/\/\*\*.*\*\//g,"");
            assert.equal(strip(v),strip(p.reference[k]));
          }
        }
        for (const c of p.cases) {
          assert.equal(c.expected,oracle(family,c,p.spec));
          examples++;
        }
        if (family==="dispatch") {
          const notifications=p.trace.filter(t=>t.step==="Notify display");
          assert.equal(notifications.length,size);
          assert.equal(String(notifications.at(-1).vars.shown),p.actual);
        }
        if (family==="ledger") {
          const owner=p.trace.filter(t=>t.step==="Deposit through counter");
          assert.equal(owner.length,size);
          assert.equal(String(owner.at(-1).vars["owner.balance"]),p.actual);
        }
        variants++;
      }
      // Independent probes must distinguish the two single faults.
      const [a,b]=bugs.slice(0,2).map(({id:bug})=>P.make({...options,bug}));
      const failures=p=>p.cases.filter(t=>t.expected!==t.actual).map(t=>t.call);
      const fa=failures(a),fb=failures(b);
      assert.ok(fa.some(c=>!fb.includes(c)) && fb.some(c=>!fa.includes(c)));
    }
  }
  console.log("Project model checks passed", {variants,examples});
}

// Only built-in generated sources are compiled here. No student code is accepted.
// Each version has its own Java package. The harness invokes every scenario and
// checks exception types. It never substitutes a mock JUnit implementation.
function runJVM() {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"studio-projects-"));
  const sources=[], runs=[];
  let comparisons=0;
  function add(file,contents) {
    fs.writeFileSync(path.join(dir,file),contents);
    sources.push(file);
  }
  try {
    for (const {id:family,bugs} of P.families) for (let depth=1;depth<=3;depth++) for (const {id:bug} of bugs) {
      const p=P.make({family,bug,seed:37+depth,depth,size:depth});
      for (const view of ["reference","files"]) {
        const pkg="variant"+runs.length;
        fs.mkdirSync(path.join(dir,pkg));
        for (const [k,v] of Object.entries(p[view])) {
          if (!k.endsWith("Test.java")) add(pkg+"/"+k,"package "+pkg+";\n"+v);
        }
        const probes=p.cases.map((c,i)=>{
          const want=view==="reference"?c.expected:c.actual;
          const file=family==="readings";
          const prepare=file ? `Files.writeString(input, ${c.call.split("UTF-8 text ")[1]});` : "";
          const call=file?"SensorLog.run(input)":c.call;
          comparisons++;
          return `{
            ${prepare}
            String observed;
            try { observed = String.valueOf(${call}); }
            catch (Exception e) { observed = e.getClass().getSimpleName(); }
            if (!"${want}".equals(observed))
              throw new AssertionError("${family} ${bug} ${view} ${depth} case ${i}: expected ${want}, saw "+observed);
          }`;
        });
        if (family==="dispatch") {
          const hits=p.call.match(/\((.*)\)/)[1];
          const trace=view==="reference" ? P.make({family,seed:37+depth,depth,size:depth,bug:"clean"}).trace : p.trace;
          const expected=trace.filter(t=>t.step==="Notify display").map(t=>t.vars.shown);
          probes.push(`java.util.List<Integer> seen = new java.util.ArrayList<>();
            Board board = new Board(new BonusPolicy(), seen::add);
            for (int hit : new int[]{${hits}}) board.record(hit);
            if (!seen.equals(java.util.List.of(${expected.join(",")}))) throw new AssertionError("${pkg} "+seen);`);
          comparisons++;
        }
        add(pkg+"/Probe.java",`package ${pkg};
          import java.nio.file.*;
          public class Probe {
            public static void run(Path input) throws Exception {
              ${probes.join("\n")}
            }
          }`);
        runs.push(pkg+".Probe.run(input);");
      }
    }
    add("Run.java",`import java.nio.file.*;
      public class Run {
        public static void main(String[] args) throws Exception {
          Path input = Path.of("fixture.txt");
          ${runs.join("\n")}
        }
      }`);
    const java=args=>execFileSync("java",args,{cwd:dir,stdio:"inherit",timeout:90000});
    java(["-m","jdk.compiler/com.sun.tools.javac.Main","-proc:none","-d",".",...sources]);
    java(["-cp",".","Run"]);
    console.log("JVM checks passed",{variants:runs.length,comparisons});
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
runProperties();
if (!process.argv.includes("--model-only")) runJVM();
