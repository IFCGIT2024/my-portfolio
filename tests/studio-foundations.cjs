"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const {make,families} = require("../docs/projects/fall-2026/studio/foundations.js");
function check(ok,message) { if (!ok) throw new Error(message); }

function args(call) {
  const s = call.slice(call.indexOf("(")+1,-1);
  if (s.startsWith("new int[]")) return [JSON.parse("[" + s.slice(10,-1) + "]")];
  if (s.startsWith("java.util.List.of(")) return [JSON.parse("[" + s.slice(18,-1) + "]")];
  return JSON.parse("[" + s + "]");
}
// Independent contract oracle. Only public requirements and the concrete Java
// call are visible here. No ASTs, interpreter, test answers or private state.
function solve(family, spec, call) {
  const [a,b] = args(call);
  if (a === null || (typeof a === "number" && (a < 0 || b < 0))) return "IllegalArgumentException";
  if (family === "conditional") return String(spec.includes("at least") ? a >= b : a <= b);
  if (family === "routing") {
    const base = Number(spec.match(/with (\d+) minutes/)[1]);
    const extras = Object.fromEntries([...spec.matchAll(/Code (\d+) adds (\d+)/g)].map(m => [m[1],Number(m[2])]));
    return String(base + (extras[a] || 0));
  }
  if (family === "arithmetic") {
    const pack = Number(spec.match(/of (\d+) items/)[1]);
    let count = 0;
    for (let total = a*b; total >= pack; total -= pack) count++;
    return String(count);
  }
  if (family === "recursion") {
    const divisor = Number(spec.match(/by (\d+)/)[1]);
    let count = 0;
    for (let power = 1; power <= a; power *= divisor) count++;
    return String(count);
  }
  const limit = family === "string" ? spec.match(/'([a-z])'/)[1] : Number(spec.match(/(?:least|most) (\d+)/)[1]);
  const high = /at least|at or after/.test(spec);
  const sequence = family === "collection" ? a.map(word => word.length) : [...a];
  return String(sequence.filter(x => x === limit || (high ? x > limit : x < limit)).length);
}
let generated = 0, outcomes = 0, mutants = 0;
for (const {id:family,bugs} of families) {
  for (const seed of [0,1,2,3,5,7,11,19,23,31,127,541,7907,19952,0xffffffff]) {
    for (const size of [1,2,3]) {
      const baseline = make({family,seed,size,bug:"clean"});
      for (const depth of [1,2,3]) {
        const ref = make({family,seed,size,depth,bug:"clean"});
        check(JSON.stringify(ref.cases) === JSON.stringify(baseline.cases),"Depth changed the contract");
        for (const {id:bug} of [...bugs,{id:"clean"}]) {
          const opts = {family,seed,bug,depth,size};
          const p = make(opts);
          const key = JSON.stringify(opts);
          const c = p.completion, src = p.reference[c.file], candidate = p.files[c.file];
          check(JSON.stringify(p) === JSON.stringify(make(opts)), "Nondeterministic " + key);
          check(ref.reference[c.file] === src && p.spec === baseline.spec,"Mutation leaked " + key);
          check(src.split(c.before).length === 2 && c.before === c.answer, "Ambiguous blank " + key);
          check(p.metrics.methods === depth && p.trace.at(-1).stack.length === 1, "Bad trace depth " + key);
          check(p.actual === String(p.trace.at(-1).vars.result), "Missing final result " + key);
          check(p.trace.every(e => e.stack.length > 0 && e.step.length && e.vars), "Bad snapshot " + key);
          check((p.actual === p.expected) === (bug === "clean"),"Missing witness " + key);
          check(p.cases.some(c => c.expected === c.actual), "No control case " + key);
          check(p.cases.some(c => c.expected === "IllegalArgumentException"), "Missing guard " + key);
          const changed = src.split("\n").filter((line,i) => line !== candidate.split("\n")[i]);
          check(changed.length === (bug === "clean" ? 0 : 1),"Bad edit count " + key);
          for (const c of p.cases) {
            check(c.expected === solve(family,p.spec,c.call),"Wrong contract answer " + key + " " + c.call);
            check(p.junit.includes(c.call), "Missing JUnit " + key);
            outcomes++;
          }
          generated++;
          if (bug !== "clean") mutants++;
        }
      }
    }
  }
}
for (const opts of [{family:"bad"},{bug:"typo"},{size:4},{depth:0}]) {
  let rejected = false;
  try { make(opts); } catch (error) { rejected = error instanceof TypeError; }
  check(rejected, "Accepted an invalid configuration");
}
console.log({generated,outcomes,mutants});

// Nest each generated class in its own namespace. Imports are shared.
// Compile uninstrumented Java and an independent branch probe side by side.
const java = [`import java.util.List;
public class Probe {
static StringBuilder history = new StringBuilder();
static boolean probeBranch(boolean test) {
  history.append(test ? 'T' : 'F');
  return test;
}
static void equal(String expected, String actual, String where) {
  if (!expected.equals(actual)) throw new AssertionError(where + " expected " + expected + " got " + actual);
}`];
let checked = 0, paths = 0, programs = 0;
const invoke = [];
for (const {id:family,bugs} of families) {
  for (const seed of [1,31]) for (const depth of [1,2,3]) {
    for (const {id:bug} of [...bugs,{id:"clean"}]) {
      const p = make({family,seed,depth,size:depth,bug});
      const c = p.completion, reference = p.reference[c.file], candidate = p.files[c.file];
      const variants = [
        [candidate,"actual"],
        [candidate.replace(/(if|while) \((.+)\) \{/g, "$1 (probeBranch($2)) {")
          .replace(/(case \d+|default):/g, '$1: history.append("$1");'),"path"]
      ];
      if (bug === "clean") variants.push(...c.alternatives.map(a => [reference.replace(c.before,a),"expected"]));
      for (const [src,kind] of variants) {
        const name = "Case" + programs++;
        invoke.push(`    ${name}.run();`);
        java.push(`  static class ${name} {`,
          src.replace("import java.util.List;","").replace("public final class","public static final class"),
          "    static void run() {");
        const checkCases = kind === "path" ? p.cases.slice(0,1) : p.cases;
        for (const row of checkCases) {
          const where = JSON.stringify(`${name} ${family} ${bug} ${row.call}`);
          java.push("      {",
            "        history.setLength(0);",
            "        String result;",
            `        try { result = String.valueOf(${row.call}); }`,
            '        catch (IllegalArgumentException ex) { result = "IllegalArgumentException"; }',
            `        equal("${kind === "expected" ? row.expected : row.actual}", result, ${where});`);
          if (kind === "path") {
            const path = p.trace.map(({vars}) => vars.selected ||
              (Object.hasOwn(vars,"condition") ? (vars.condition ? "T" : "F") : "")).join("");
            java.push(`        equal("${path}", history.toString(), ${where});`);
            paths++;
          }
          java.push("      }");
          checked++;
        }
        java.push("    }","  }");
      }
    }
  }
}
java.push("  public static void main(String[] args) {",...invoke,"  }","}");
const dir = fs.mkdtempSync(path.join(os.tmpdir(),"studio-probes-"));
try {
  fs.writeFileSync(path.join(dir,"Probe.java"),java.join("\n"));
  const opts = {cwd:dir,timeout:90000,stdio:"inherit"};
  execFileSync("java",["-m","jdk.compiler/com.sun.tools.javac.Main","-encoding","UTF-8","Probe.java"],opts);
  execFileSync("java",["-cp",".","Probe"],opts);
  console.log({programs,checked,paths});
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
