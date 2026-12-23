"use strict";
const L = require("../docs/projects/fall-2026/studio/learning.js");
let checks = 0;
function check(condition, message) {
  if (!condition) throw Error(message);
  checks++;
}
function equal(actual, expected, label) {
  check(actual === expected, label + ". Expected " + expected + ", observed " + actual);
}

const day = 86400000;
const base = {
  skill: "trace", task: "predict", program: "loop:1:clean",
  kind: "recall", result: "pass", helped: false, confidence: "sure"
};
const add = (events, changes = {}, time = 0) => L.record(events, {...base, ...changes}, time);
const stats = (events, now = 0) => L.summary(events, "trace", now);
const entered = new Set();
for (const skill of L.skills) {
  check(!entered.has(skill.id), "No duplicate competency");
  check(skill.prereqs.every(id => entered.has(id)), "Acyclic ordered graph");
  check(skill.outcome && skill.transfer && skill.hint && skill.rubric.length >= 2, "Explicit evidence criteria");
  entered.add(skill.id);
}
equal(entered.size, 10, "Competency coverage");
equal(L.recommend([], 0).skill, "read", "First step");
equal(stats([]).due, null, "No false scheduling for unseen outcome");

for (const patch of [
  {kind:"exposure"}, {kind:"recognition"}, {helped:true},
  {confidence:"guess"}, {result:"unverified"}, {result:"miss"}
]) {
  const log = add([], patch);
  equal(stats(log).independent, 0, "No credit " + JSON.stringify(patch));
  equal(stats(add(log, {program:"loop:1:fault"})).independent, 0, "Variant is not independent");
}
const exposure = add([], {kind:"exposure", result:"unverified", skill:"read"});
equal(L.recommend(exposure, 0).task, "predict", "Fade demonstration");
equal(stats(add(exposure)).independent, 0, "Seen in another skill");
equal(stats(add(add([], {kind:"exposure"}), {program:"loop:2", distance:"near"})).near, 0, "Need prior success");
const baseline = add([]);
equal(stats(baseline).independent, 1, "First checked answer");
equal(stats(baseline).recall, 1, "Recall");
equal(stats(baseline).due, day, "First interval");
equal(stats(add(baseline, {program:"loop:2", distance:"far"})).far, 0, "Same family cannot be far");
equal(stats(add(baseline, {program:"string:2", distance:"near"})).near, 0, "Different family cannot be near");
const identical = add([], {fingerprint:"case-a_7.2"});
const duplicate = add(identical, {program:"loop:2", fingerprint:"case-a_7.2", distance:"near"}, day);
equal(stats(duplicate).nearAttempts, 0, "Duplicate content across seeds cannot be transfer");
equal(stats(duplicate).retentionAttempts, 0, "Duplicate content cannot count as delayed retrieval");
equal(stats(duplicate).repeated, 1, "Identical content is a repeat");
equal(stats(add(identical, {program:"loop:1:other", fingerprint:"variant-b"})).independent, 1, "Changing variant cannot evade seed check");
equal(stats(add(identical, {program:"loop:2", fingerprint:"different-item",distance:"near"})).near, 1, "Genuinely new item accepted");
const replay = add(identical, {program:"string:1", fingerprint:"case-a_7.2",distance:"far"});
equal(stats(replay).farAttempts, 0, "Renaming identical material cannot make it distant");
for (const patch of [{kind:"recognition"}, {kind:"exposure"}, {kind:"production",result:"unverified"}, {helped:true}, {confidence:"guess"}]) {
  const seen = add(baseline, {program:"string:1", distance:"far", ...patch});
  equal(stats(seen).farAttempts, 0, "No far attempt credit for non-independent evidence");
  equal(stats(add(seen, {program:"string:2", distance:"far"})).farAttempts, 0, "Prior family encounter rules out far transfer");
}
const missedFar = add(baseline, {program:"string:3", distance:"far", result:"miss"});
equal(stats(missedFar).far, 0, "Failed transfer");
equal(stats(missedFar).farAttempts, 1, "Keep missed far denominator");
equal(stats(add(missedFar, {program:"string:4", distance:"far"})).farAttempts, 1, "Fail then retry cannot inflate far success");
const near = add(baseline, {program:"loop:2", distance:"near", kind:"application"}, day - 1);
equal(stats(near).near, 1, "Fresh case, same family, explicit transfer");
equal(stats(near).application, 1, "Application");
equal(stats(near).retention, 0, "Too soon");
equal(stats(add(near, {program:"loop:3"}, day)).retention, 0, "Time since last activity");
equal(stats(add(near, {program:"loop:2:other"}, day*2)).retention, 0, "Familiar case after delay");
const far = add(near, {program:"string:3", distance:"far", kind:"application"}, 2*day);
equal(stats(far).far, 1, "First new family");
equal(stats(far).retention, 1, "Far and delayed counted separately");
equal(stats(far).due, 5*day, "After delayed success");
equal(L.recommend(far, 5*day).task, "review", "Prioritize due reviews");
const back = add(far, {program:"string:6"}, 0);
equal(stats(back).retention, 1, "Backward clock earns no extra credit");
equal(stats(back).last, 2*day, "Backward clock does not break event order");
const drafts = add([], {skill:"read", kind:"production", result:"unverified"});
equal(L.recommend(drafts, 0).skill, "trace", "Draft does not lock next skill");
equal(L.summary(drafts, "read").independent, 0, "Draft remains unverified");
let mixed = [];
for (let i=0; i<10; i++) {
  const skill = L.recommend(mixed,i).skill;
  const draft = skill !== "trace";
  mixed = add(mixed, {skill, program:"loop:"+i, kind:draft?"production":"application", result:draft?"unverified":"pass"}, i);
}
equal(new Set(mixed.map(e=>e.skill)).size, 10, "Practice all skills despite reviewer-only evidence");
mixed = add(mixed, {skill:"read", program:"loop:20", kind:"production", result:"unverified"}, 10);
equal(L.recommend(mixed,10).task, "transfer", "Draft-only skills cannot starve transfer");
equal(L.recommend(mixed,10).skill, "trace", "Suggest checked skill for transfer");
const missed = add(far, {program:"string:4", result:"miss"}, 5*day);
equal(stats(missed).due, 6*day, "Miss resets interval");
equal(stats(missed).retentionAttempts, 2, "Include failed retrieval");
equal(stats(missed).retention, 1, "Exclude failed retrieval from successes");
equal(stats(missed).overconfident, 1, "Sure and incorrect");
equal(L.recommend(missed, 5*day).task, "investigate", "Remediate");
let rows = baseline;
for (let n = 1; n < 16; n++) {
  const due = stats(rows).due;
  rows = add(rows, {program:"loop:" + (n + 1)}, due);
  equal(stats(rows).retention, n, "Track repeated spacing");
  check(stats(rows).due <= due + 14*day, "Cap interval");
}

const storage = {
  text: null,
  getItem() { return this.text; },
  setItem(key, value) { this.text = value; },
  removeItem() { this.text = null; }
};
check(L.save(far, storage, 2 * day), "Save works");
equal(JSON.stringify(L.load(storage, 2*day)), JSON.stringify(far), "Round-trip");
check(!L.save(baseline, storage, 2*day), "Stale snapshot rejected");
check(!L.save(add([], {program:"other:8"}), storage, 2*day), "Conflicting history rejected");
check(L.clear(storage), "Explicit recovery");
equal(L.load(storage).length, 0, "Cleared");
storage.text = JSON.stringify({version:1, events:baseline});
const migrated = L.load(storage, 0);
equal(migrated.length, 1, "Migration keeps seen cases");
equal(stats(migrated).exposure, 1, "Migration is exposure only");
equal(stats(migrated).independent, 0, "No inferred credit");
check(L.save(migrated, storage, 0), "Migration saved");
equal(JSON.parse(storage.text).version, 2, "Current version");
const badInputs = [
  "{", "null", "[]", '{"version":3,"events":[]}',
  ...[{skill:"none"}, {program:"oops"}, {fingerprint:"unsafe string*"}, {fingerprint:"x".repeat(65)}, {fingerprint:0}, {kind: "bogus"}, {time:1}, {helped:"false"}, {confidence:"100%"}]
      .map(patch => JSON.stringify({version:2, events:[{...baseline[0], ...patch}]}))
];
for (const raw of badInputs) {
  storage.text = raw;
  equal(L.load(storage, 0).length, 0, "Corrupt history ignored");
  check(!L.save([], storage, 0), "Protect unreadable history");
  equal(storage.text, raw, "No implicit delete");
}
const denied = {getItem() { throw Error("blocked"); }, removeItem() { throw Error("blocked"); }};
check(!L.save(baseline, denied), "Write error handled");
equal(L.load(denied).length, 0, "Read error handled");
check(!L.clear(denied), "Clear error handled");

// Deterministic mixed logs. Evidence channels cannot outgrow eligible attempts.
for (let seed = 0; seed < 30; seed++) {
  let x = seed;
  const pick = values => values[(x = (x * 1664525 + 1013904223) >>> 0) % values.length];
  let log = [];
  for (let index = 0; index < 75; index++) {
    log = add(log, {
      program: pick(["loop","class","file"]) + ":" + pick([1,2,3,4,5,6,7]),
      kind: pick(["exposure", "recognition","application","production","recall"]),
      helped: pick([true,false,false]), result:pick(["pass","miss","unverified","pass","pass"]),
      distance:pick(["near","far",null]), confidence:pick(["sure","guess",null])
    }, day*index);
  }
  const s = stats(log, 75*day);
  check(s.independent <= 21 && s.independent <= s.independentAttempts, "No double credit");
  check(s.independent === s.application + s.recall + s.production, "Count by construct");
  check(s.far + s.near <= s.independent && s.retention <= s.independent, "Eligible evidence");
  check(s.attempts + s.unverified + s.exposure === log.length, "Each event accounted for once");
  check(s.independentAttempts <= s.attempts && s.retention <= s.retentionAttempts, "Correct denominators");
}
console.log("Learning model checks passed", checks);
