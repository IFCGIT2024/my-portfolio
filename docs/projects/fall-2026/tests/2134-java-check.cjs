"use strict";

// Run with Node and a JDK. Both versions of each exercise run on the JVM,
// independently of the browser's calculation of the answer.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { generate } = require("../java-drills-core.js");

const classes = [];
const runs = [];
const expected = [];

function addClass(name, code, cases, key, config) {
  const checks = cases.map(test => {
    const { call } = test;
    expected.push({ label: `${name} ${JSON.stringify(config)} ${call}`, value: String(test[key]) });
    return `try { System.out.println(${call}); }
            catch (RuntimeException e) { System.out.println(e.getClass().getSimpleName()); }`;
  });
  classes.push(`static class ${name} {
    ${code}
    static void runExamples() { ${checks.join("\n")} }
  }`);
  runs.push(`${name}.runExamples();`);
}

// Compile the whole matrix once, with each method pair in its own namespace.
let count = 0;
for (const level of ["easy", "medium", "hard"]) {
  for (const loop of ["for", "while", "do", "each"]) {
    for (let variables = 1; variables <= 6; variables++) {
      for (const methods of [1, 2]) {
        for (let sample = 0; sample < 2; sample++) {
          const seed = 2134 + count++ * 7919;
          const config = { seed, level, loop, variables, methods, bug: "auto" };
          const drill = generate(config);
          const { code, bugCode, tests, witness, bug } = drill;
          const cases = new Map();
          // The displayed call and failing example can also appear in the test list.
          for (const example of [drill, ...tests, ...(witness ? [witness] : [])]) {
            const { call, result, bugResult } = example;
            const pair = { call, result, bugResult };
            if (cases.has(call)) assert.deepEqual(pair, cases.get(call), `Seed ${seed}: conflicting answers`);
            cases.set(call, pair);
          }
          if (witness) assert.notEqual(witness.result, witness.bugResult, `Seed ${seed}: ineffective witness`);
          else assert.equal(bug, "naming", `Seed ${seed}: missing witness`);
          const inputs = [...cases.values()];
          addClass("Correct" + seed, code, inputs, "result", config);
          addClass("Mutant" + seed, bugCode, inputs, "bugResult", config);
        }
      }
    }
  }
}

const dir = mkdtempSync(join(tmpdir(), "csci2134-"));
try {
  const source = `class DrillCheck {
    ${classes.join("\n")}
    public static void main(String[] args) { ${runs.join("\n")} }
  }`;
  writeFileSync(join(dir, "DrillCheck.java"), source);
  const run = args => execFileSync("java", args, { cwd: dir, encoding: "utf8", timeout: 60000 });
  run(["-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding", "UTF-8", "DrillCheck.java"]);
  const actual = run(["-cp", ".", "DrillCheck"]).trimEnd().split(/\r?\n/);
  assert.equal(actual.length, expected.length, "Unexpected number of Java results");
  expected.forEach(({ label, value }, i) => assert.equal(actual[i], value, label));
  console.log(`JVM verified ${expected.length} results across ${count} programs and their mutants.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
