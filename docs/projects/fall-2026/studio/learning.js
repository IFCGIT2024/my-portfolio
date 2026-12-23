(function (root, build) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = build();
  else root.Learning = build();
})(globalThis, function () {
  "use strict";

  // Prerequisites are advisory. Each rubric asks for observable work.
  const skills = [
    {
      id: "read", title: "Read a brief", prereqs: [],
      outcome: "Turn a requirement into a tiny algorithm and clarify one uncertain case.",
      hint: "Underline the input and result. Try the smallest example before naming any Java variables.",
      rubric: ["Name the input, result and relevant constraints.", "Give ordered steps and a concrete example.", "Ask a question if two outputs fit the same input."],
      transfer: "Repeat with an unfamiliar rule and explain which assumptions changed."
    },
    {
      id: "trace", title: "Trace execution", prereqs: ["read"],
      outcome: "Predict a result, then reconstruct the calls, branch choices and state that produced it.",
      hint: "Keep a row per change. Copy argument values into the callee. Two references can point to the same object.",
      rubric: ["Commit to a result before inspecting the trace.", "Show the decisive condition and values.", "Explain the return, exception or visible state."],
      transfer: "Follow the same decision through a helper, recursive call or event handler."
    },
    {
      id: "contracts", title: "Write a contract", prereqs: ["read"],
      outcome: "Describe a method so someone else can test it without reading its body.",
      hint: "Separate what the type system accepts from the values your method promises to handle.",
      rubric: ["Describe all parameters and their valid ranges.", "State the result and any changes to state.", "Give a precise condition for each promised exception."],
      transfer: "Reconcile conflicting documentation and requirements on a new API."
    },
    {
      id: "test", title: "Design tests", prereqs: ["contracts", "trace"],
      outcome: "Write JUnit tests from the contract and find a branch the first tests miss.",
      hint: "Choose expected results from the brief. Try both sides of a boundary, then inspect which decisions ran.",
      rubric: ["Derive expected values without using the implementation.", "Cover an ordinary case and a boundary or error.", "Show an uncovered branch or justify coverage.", "Demonstrate that a faulty implementation fails a relevant assertion."],
      transfer: "Design tests against a different public API without depending on its private helpers."
    },
    {
      id: "debug", title: "Diagnose a fault", prereqs: ["test"],
      outcome: "Separate symptoms from causes and show why a minimal change repairs a failure.",
      hint: "Find the first state that disagrees with your prediction. A wrong test or an unclear rule can also explain a failure.",
      rubric: ["Reproduce the symptom with a small input.", "State a hypothesis and a test that could disprove it.", "Localize the cause or explain why clarification is needed.", "Check the repair against the failing and previously passing cases."],
      transfer: "Investigate an unfamiliar failing case without being told if the fault is in the code, test or brief."
    },
    {
      id: "guard", title: "Protect invariants", prereqs: ["contracts", "test"],
      outcome: "Place a defensive check at a boundary and preserve valid object state on failure.",
      hint: "An int can be negative. Decide who owns that rule and check it before changing anything.",
      rubric: ["Distinguish compile-time rejection from bad runtime values.", "Locate the check and justify its exception.", "Test the last valid and first invalid inputs and verify unchanged state."],
      transfer: "Apply a precondition to a constructor, file input or state transition."
    },
    {
      id: "build", title: "Implement a method", prereqs: ["trace", "contracts", "test"],
      outcome: "Write Java from a specification and defend its behavior on unseen cases.",
      hint: "Write the signature first. Pick a base case and a rule that stays true after each update.",
      rubric: ["Choose types and a terminating algorithm.", "Implement the documented result and edge cases.", "Compile and check independent examples, including an unseen input."],
      transfer: "Solve a related requirement with a different representation or control structure."
    },
    {
      id: "design", title: "Model responsibilities", prereqs: ["contracts", "guard"],
      outcome: "Draw a class model and justify access, object ownership and substitutability.",
      hint: "Identify the caller. Public methods promise behavior to clients. A private helper is a choice the owner can still change.",
      rubric: ["Label classes and distinguish uses, implements and extends.", "Trace a call to the concrete receiver.", "Justify visibility and one responsibility or dependency trade-off."],
      transfer: "Adapt a design to a new collaborator and defend the smallest useful public surface."
    },
    {
      id: "refactor", title: "Refactor safely", prereqs: ["debug", "build", "design"],
      outcome: "Improve a design while preserving a defined set of observable behaviors.",
      hint: "Write characterization tests through a public entry point. A test that calls an extracted helper can break when the behavior stays the same.",
      rubric: ["State the smell and behavior to preserve.", "Make one structural change separately from any bug fix.", "Compare results, exceptions and state before and after.", "Explain the effect on coupling or cohesion."],
      transfer: "Restructure an unfamiliar dependency and keep its clients working."
    },
    {
      id: "integrate", title: "Change a project", prereqs: ["refactor", "guard"],
      outcome: "Extend an unfamiliar multi-class system from a change request through regression testing.",
      hint: "Map one event from input to state to output. Mark which component owns each decision before editing.",
      rubric: ["Trace a feature across classes and clarify acceptance criteria.", "Add a failing public test for the requested change.", "Implement the smallest coherent change.", "Demonstrate new behavior and regression results and explain remaining risks."],
      transfer: "Repeat the full workflow in another domain without a worked solution."
    }
  ];

  const key = "csci2134.studio.learning";
  const version = 2;
  const day = 86400000;
  const known = new Set(skills.map(s => s.id));
  const id = /^[A-Za-z0-9_.:-]{1,64}$/;
  const programId = /^[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+(?::[A-Za-z0-9_.-]+)*$/;
  const kinds = ["exposure", "recognition", "recall", "application", "production"];
  const results = ["unverified", "pass", "miss"];

  function valid(row, now) {
    return !!row && typeof row === "object" && !Array.isArray(row)
      && known.has(row.skill) && typeof row.task === "string" && id.test(row.task)
      && typeof row.program === "string" && row.program.length <= 180 && programId.test(row.program)
      && (row.fingerprint === undefined || (typeof row.fingerprint === "string" && id.test(row.fingerprint)))
      && kinds.includes(row.kind) && results.includes(row.result)
      && typeof row.helped === "boolean"
      && [null, "guess", "unsure", "sure"].includes(row.confidence)
      && [null, "near", "far"].includes(row.distance)
      && Number.isSafeInteger(row.time) && row.time >= 0 && row.time <= now;
  }

  function validLog(rows, now) {
    return Array.isArray(rows) && rows.every((row, i) => valid(row, now) && (!i || row.time >= rows[i - 1].time));
  }

  function record(events, item, now = Date.now()) {
    const row = {
      skill: item.skill, task: item.task, program: item.program, kind: item.kind,
      result: item.result ?? "unverified", helped: item.helped ?? false,
      confidence: item.confidence || null, distance: item.distance || null, time: now
    };
    if (item.fingerprint != null) row.fingerprint = item.fingerprint;
    // A backwards clock cannot earn delayed evidence or crash the current session.
    if (events.length) row.time = Math.max(row.time, events[events.length - 1].time);
    if (!valid(row, row.time) || !validLog(events, row.time)) throw new TypeError("Invalid learning event or device time.");
    return events.concat(row);
  }

  // Version 1 stored only viewed tasks with no trustworthy grading fields.
  // Never infer independent work from that record.
  function decode(raw, now) {
    if (raw === null) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data?.events)) throw new Error("Missing history");
    let rows;
    if (data.version === 1) {
      rows = data.events.map(({skill, task, program, time}) => ({
        skill, task, program, time, result: "unverified", kind: "exposure",
        helped: true, confidence: null, distance: null
      }));
    } else if (data.version === version) rows = data.events;
    if (!validLog(rows, now)) throw new Error("Unsupported or corrupt history");
    return rows;
  }

  function load(storage, now = Date.now()) {
    try { return decode((storage || globalThis.localStorage).getItem(key), now); }
    catch { return []; }
  }

  function save(events, storage, now = Date.now()) {
    if (!validLog(events, now)) return false;
    try {
      const target = storage || globalThis.localStorage;
      const old = decode(target.getItem(key), now);
      // Prefer a visible save error to silently overwriting another tab or a newer schema.
      if (old.length > events.length ||
          old.some((r, i) => JSON.stringify(r) !== JSON.stringify(events[i]))) return false;
      target.setItem(key, JSON.stringify({version, events}));
      return true;
    } catch { return false; }
  }

  function clear(storage) {
    try { (storage || globalThis.localStorage).removeItem(key); return true; }
    catch { return false; }
  }

  // One first response per family + seed across tasks, variants and skills.
  // Identical items can recur under different seeds. Track the actual material too.
  // Seeing a worked case in one panel makes it familiar in all other panels.
  function summary(events, skill, now = Date.now()) {
    const seen = new Set(), seenContent = new Set(), encountered = new Set(), families = new Set();
    const s = {
      exposure: 0, recognition: 0, assisted: 0, independent: 0,
      recall: 0, application: 0, production: 0, near: 0, far: 0, retention: 0,
      unverified: 0, attempts: 0, misses: 0, overconfident: 0, confidentAttempts: 0, guesses: 0, repeated: 0,
      independentAttempts: 0, nearAttempts: 0, farAttempts: 0, retentionAttempts: 0,
      due: null, last: null, lastResult: null, reason: ""
    };
    let intervalIndex = 0;
    for (const e of events) {
      const [family, seed] = e.program.split(":");
      const caseId = family + ":" + seed;
      const fresh = !seen.has(caseId) && !seenContent.has(e.fingerprint);
      const newFamily = !encountered.has(family);
      seen.add(caseId);
      encountered.add(family);
      if (e.fingerprint) seenContent.add(e.fingerprint);
      if (e.skill !== skill) continue;

      const spaced = s.independent > 0 && e.time - s.last >= day;
      s.last = e.time;
      if (e.kind === "exposure") s.exposure++;
      else if (e.result === "unverified") s.unverified++;
      else {
        s.attempts++;
        const pass = e.result === "pass";
        s.lastResult = e.result;
        if (!pass) {
          s.misses++;
          if (e.confidence === "sure") s.overconfident++;
          intervalIndex = 0;
        }
        if (e.confidence === "guess") s.guesses++;
        if (e.confidence === "sure") s.confidentAttempts++;
        if (!fresh) s.repeated++;
        if (e.kind === "recognition") s.recognition++;
        if (e.helped) s.assisted++;
        if (fresh && e.kind !== "recognition" && !e.helped && e.confidence !== "guess") {
          s.independentAttempts++;
          const near = e.distance === "near" && families.has(family);
          const far = e.distance === "far" && families.size > 0 && newFamily;
          if (near) s.nearAttempts++;
          if (far) s.farAttempts++;
          if (spaced) s.retentionAttempts++;
          if (pass) {
            s.independent++;
            s[e.kind]++;
            families.add(family);
            if (near) s.near++;
            if (far) s.far++;
            if (spaced) {
              s.retention++;
              intervalIndex = Math.min(3, intervalIndex + 1);
            }
          }
        }
      }
    }
    if (s.last !== null) s.due = s.last + [1, 3, 7, 14][intervalIndex] * day;
    s.reason = s.last === null ? "Start with a worked example."
      : s.lastResult === "miss" ? "Explain the first mismatch, then retry on a fresh case."
      : s.due <= now ? "Return after a gap. Attempt a fresh case before opening help."
      : !s.independent && s.unverified ? "Draft remains unverified. Check it against the criteria and collect test results."
      : !s.independent && s.recognition ? "You have selected an answer. Produce your own on a fresh case."
      : !s.independent ? "Try a new case with no hints and give your own answer."
      : !s.near ? "Keep the structure and change the input or rule."
      : !s.far ? "Try the same reasoning in a different program family."
      : "Revisit after a gap or use the skill in a larger project.";
    return s;
  }

  function recommend(events, now = Date.now()) {
    const rows = skills.map(skill => ({...skill, ...summary(events, skill.id, now)}));
    function suggestion(row, task, reason = row.reason) {
      return { skill: row.id, task, reason };
    }
    const overdue = rows.filter(row => row.due !== null && row.due <= now).sort((a,b) => a.due - b.due);
    if (overdue.length) return suggestion(overdue[0], "review", "Try a fresh case after a gap, before inspecting a solution.");
    const last = rows.find(row => row.id === events[events.length - 1]?.skill);
    if (last?.lastResult === "miss") return suggestion(last, "investigate");
    const explored = new Set(rows.filter(row => row.last !== null).map(row => row.id));
    const next = rows.find(row => !explored.has(row.id) && row.prereqs.every(id => explored.has(id)));
    if (last && last.exposure > 0 && !last.attempts && !last.unverified) {
      return suggestion(last, "predict", "Cover the solution and predict a result for a fresh case.");
    }
    if (next) {
      const why = last && !last.independent ? "This is a practice sequence. The previous skill still needs independent evidence."
        : "Try the next skill and relate it to the cases you have seen.";
      return suggestion(next, "orient", why);
    }
    // Rotate by recency so reviewer-only skills cannot indefinitely
    // displace transfer opportunities for objectively checked skills.
    const pending = rows.filter(row => !row.independent || !row.near || !row.far)
      .sort((a,b) => a.last - b.last);
    if (pending.length) return suggestion(pending[0], pending[0].independent ? "transfer" : "predict");
    return suggestion(rows.sort((a,b) => a.due - b.due)[0], "review", "Revisit a skill with a new example. Your scheduled reviews are still ahead.");
  }

  return {skills, load, save, record, clear, summary, recommend};
});
