"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const D = require("../java-drills-core.js");
const Q = require("../java-drills-tasks.js");

function* configurations() {
  let seed = 0;
  for (const level of ["easy", "medium", "hard"])
    for (const loop of Object.keys(D.loops))
      for (const operation of Object.keys(D.operations))
        for (const methods of [1, 2])
          for (let variables = 1; variables <= 6; variables++)
            yield {seed: seed++, level, loop, operation, methods, variables};
}

test("seed, options and choice order survive JSON and URL replay across drills", () => {
  for (const seed of [0, 1, 2134, 0xffffffff]) {
    const options = {seed, level: "hard", methods: 2, variables: 5, bug: "argument"};
    const p = D.generate(options);
    assert.deepEqual(D.generate(JSON.parse(JSON.stringify(options))), p);
    for (const q of Q.build(p)) {
      const params = new URLSearchParams({...options, drill: q.id});
      const replay = D.generate(Object.fromEntries(new URLSearchParams(params.toString())));
      assert.deepEqual(replay, p);
      const same = Q.build(replay).find(t => t.id === q.id);
      assert.deepEqual(same, q);
      assert.deepEqual(Q.choices(same, replay.seed), Q.choices(q, seed));
    }
  }
  assert.notEqual(D.generate({seed: 0}).code, D.generate({seed: 2134}).code);
});

test("each configuration yields distinct tasks and one correct choice per multiple choice drill", () => {
  for (const options of configurations()) {
    const p = D.generate(options), tasks = Q.build(p);
    for (const [key, value] of Object.entries(options)) assert.equal(p[key], value);
    assert.equal(new Set(tasks.map(q => q.id)).size, tasks.length);
    const answers = {};
    for (const q of tasks) {
      assert.ok(q.prompt && q.hint && q.explanation);
      assert.doesNotMatch(JSON.stringify(q), /undefined|NaN/);
      if (q.kind === "trace" || q.kind === "match") continue;
      const choices = Q.choices(q, p.seed);
      assert.equal(choices.length, 4, q.id);
      assert.equal(new Set(choices.map(c => c.text)).size, 4, q.id);
      assert.deepEqual(choices.filter(c => c.correct).map(c => c.text), [q.choices[q.answer]]);
      answers[q.id] = q.choices[q.answer];
    }
    const expected = {
      bug: D.bugs[p.bug], line: "Line " + p.diagnosis.line, actual: String((p.witness || p.tests[5]).bugResult),
      complete: p.lines[p.line.compare - 1].trim(), output: String(p.result), count: String(2 ** p.values.length),
      path: p.trace.map(t => t.pass ? "T" : "F").join(" → "), signature: p.signature, problem: p.brief,
      javadoc: p.doc, param: p.paramDoc, returns: p.returnDoc, throws: p.throwsDoc,
      boundary: `assertEquals(${p.tests[2].result}, ${p.tests[2].call});`
    };
    for (const [id, text] of Object.entries(expected)) assert.equal(answers[id], text, id);
    assert.deepEqual(tasks.find(q => q.id === "match").pairs.map(pair => pair.join(" ")),
      [p.paramDoc, p.returnDoc, p.throwsDoc]);
    assert.equal(tasks.find(q => q.kind === "trace").snippet, p.call);
    assert.notEqual(D.execute(D.mutate(p, "boundary"), [p.limit]).result, p.tests[2].result);
  }
});

test("the counted paths are feasible and the trace follows the loop direction", () => {
  for (const options of configurations()) {
    const p = D.generate(options), n = p.values.length;
    assert.deepEqual(p.trace.map(t => t.value), p.backwards ? p.values.slice().reverse() : p.values);
    assert.equal(p.trace.at(-1).after, p.result);
    const yes = p.trace.find(t => t.pass).value, no = p.trace.find(t => !t.pass).value;
    const paths = new Set();
    for (let bits = 0; bits < 2 ** n; bits++) {
      const input = Array.from({length: n}, (_, i) => bits & (1 << i) ? yes : no);
      paths.add(D.execute(p, input).trace.map(t => +t.pass).join(""));
    }
    assert.equal(paths.size, 2 ** n);
  }
});

test("each compatible mutation preserves the reference and explains a real change", () => {
  const seen = new Set();
  for (const options of configurations()) {
    const reference = D.generate(options);
    for (const bug of D.availableBugs(reference)) {
      seen.add(bug);
      const p = D.generate({...options, bug}), d = p.diagnosis;
      assert.equal(p.bug, bug);
      for (const key of ["code", "brief", "doc", "call", "result"]) assert.equal(p[key], reference[key]);
      assert.deepEqual(p.trace, reference.trace);
      assert.ok(d.reason && d.fix && d.broken);
      assert.equal(p.bugCode.split("\n")[d.line - 1].trim(), d.broken);
      assert.notEqual(p.lines[d.line - 1].trim(), d.broken);
      if (bug === "naming") {
        assert.equal(p.witness, undefined);
        assert.ok(p.tests.every(t => t.result === t.bugResult));
        assert.equal(p.bugCode.replaceAll("maximum", p.total), p.code);
      } else {
        const w = p.witness;
        assert.ok(w, JSON.stringify({...options, bug}));
        assert.notEqual(w.result, w.bugResult);
        assert.equal(w.result, D.execute(p, w.input).result);
        assert.equal(w.bugResult, D.execute(D.mutate(p, bug), w.input).result);
      }
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(D.bugs)));
});

test("the first drill shows a repeated argument and keeps its example when settings are pinned", () => {
  const p = D.generate({seed:19952, level:"easy"});
  assert.equal(p.bug,"argument");
  assert.deepEqual([p.witness.input,p.witness.result,p.witness.bugResult],[[9],0,9]);
  const {seed,level,methods,loop,variables,operation,bug} = p;
  const pinned = D.generate({seed,level,methods,loop,variables,operation,bug});
  assert.equal(pinned.code,p.code);
  assert.equal(pinned.call,p.call);
  assert.equal(pinned.bugCode,p.bugCode);
});
