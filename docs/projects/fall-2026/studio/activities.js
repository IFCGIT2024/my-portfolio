// One visible learning target at a time. Open products never receive a machine grade.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Activities = factory();
})(globalThis, function () {
  "use strict";
  const steps = [
    ["orient","read","Worked example","Follow the plan","Study the requirement, then match each step to a line. What would change if one input doubled or the sequence were empty?","worked"],
    ["plan","read","Plan the solution","Write the algorithm","Describe the input, output and smallest useful example. Write three short steps without Java syntax. Which change to the brief would force you to change a step?","brief"],
    ["contract","contracts","Read the contract","Predict the required outcome","Use only the requirement. What should this call return or throw? Enter a value or the exception class name.","brief"],
    ["document","contracts","Write Javadoc","Tell a caller what to expect","Write a summary, one @param per parameter, @return and any @throws. Separate what Java checks from what the method must validate. Include one example.","brief"],
    ["predict","trace","Predict a result","What will the code do?","Follow the source as written, even if it disagrees with the brief. Enter the returned value or the exception class name.","source"],
    ["investigate","trace","Investigate a trace","Count the live calls","How many frames are on the modelled stack at its deepest point for this call? Include the entry method. Count simultaneous frames, excluding library calls and the test harness.","source"],
    ["complete","build","Complete a method","Fill the gap","Replace the ▢ in the reference implementation. Enter only the missing Java fragment. Other valid solutions can be saved for review.","source"],
    ["guard","guard","Check a boundary","Name the failure","Read the signature and requirement. For this type-correct input, name the exception the contract requires. Explain why a value can pass the compiler and still fail a guard.","brief"],
    ["test","test","Design a test","Set the test oracle","Before seeing the implementation, give the outcome a JUnit assertion should expect for this call. Use a value or exception class name. Explain which fault this test could expose.","brief"],
    ["junit","test","Write JUnit tests","Build a regression suite","Use the public API. Start with an ordinary case, a boundary and a rejected input. Then inspect the source and add a case that reaches a missed branch. Record an expected failure before editing production code.","edit"],
    ["debug","debug","Diagnose a fault","Locate the cause","Read the supplied artefacts. State a symptom, give two possible causes and propose an input that separates them. Inspect the cases to test your prediction. Which diagnosis best fits all the evidence?","source"],
    ["repair","debug","Repair and retest","Make a minimal repair","Reproduce a symptom before editing. Locate the earliest wrong state and isolate each cause. If the test or comment is wrong, repair that artefact. If the brief is incomplete, ask a precise question. Justify leaving sound code alone.","edit"],
    ["modify","build","Modify the behaviour","Change one rule","Before editing, write one failing test for the change. Preserve the rest of the contract.","edit"],
    ["create","build","Implement independently","Start from the public API","Use the brief to write a fresh implementation with the shown public signature. Write tests before opening the model. You may choose different algorithms and helpers.","edit"],
    ["design","design","Draw a class diagram","Map the collaborators","Build a compact UML dependency view of the supplied classes. Include roles, inheritance and interfaces. Explain the difference between a class dependency and two references to the same object. Justify what should be public.","diagram"],
    ["refactor","refactor","Refactor safely","Protect the public contract","Capture current behaviour with public tests. Refactor one responsibility without changing observable results. Explain how tests of a public helper would constrain a later rename or extraction.","edit"],
    ["integrate","integrate","Project challenge","Own the change","Trace a public call across files. Resolve any defects or unclear rules before extending the design. Keep the repair, refactor and feature separate. Deliver your source, JUnit tests, UML sketch and a short change report with evidence.","edit"]
  ].map(([id,skill,label,title,prompt,pane])=>({id,skill,label,title,prompt,pane}));
  const get = id => steps.find(t=>t.id===id);
  function offer(id, m, seed) {
    const t = {...get(id)};
    const exception = m.cases.filter(c=>/Exception$/.test(c.expected));
    const valid = m.cases.filter(c=>!/Exception$/.test(c.expected));
    const selected = (set, n) => set[n % set.length] || m.cases[0];
    const first = m.cases[0];
    const diagnosis = m.diagnosis.cause + " " + m.diagnosis.fix;
    const depth = Math.max(...m.trace.map(x=>x.stack.length));
    if (["contract","guard","test","predict","investigate"].includes(id)) {
      const c = id==="guard" ? selected(exception,seed) : id==="test" ? selected(m.cases.slice(1),seed) :
        id==="contract" ? selected(valid,seed) : first;
      const stack = m.trace.find(frame=>frame.stack.length===depth).stack;
      t.call = c.call;
      t.answer = String(id==="predict" ? c.actual : id==="investigate" ? depth : c.expected);
      t.kind = id==="guard" ? "recall" : "application";
      t.why = id==="investigate" ? "The deepest stack runs from " + stack.join(" → ") + ". Count active calls, excluding calls that have already returned."
        : id==="predict" ? "The final step is “" + m.trace.at(-1).step + "”. " + (c.actual!==c.expected ? "The brief calls for "+c.expected+". "+diagnosis : c.why)
        : c.why + (c.expected!==c.actual ? " The supplied code instead gives "+c.actual+". Inspect the first divergence." : "");
      if (id==="guard" && !exception.length) t.prompt = "Give the required value for this legal call and explain the nearest invalid input.";
      if (id==="guard") t.why += " Replacing the first argument with new Object() would fail type checking for this API, before any method body runs.";
    }
    if (id==="debug") {
      t.call=m.call;
      t.kind="recognition";
      t.why=diagnosis;
    }
    if (id==="complete") {
      t.kind="application"; t.answer=m.completion.answer;
      t.why=m.completion.why;
      t.options=m.completion.alternatives||[];
    }
    if (id==="orient") t.kind="exposure";
    if (["modify","integrate"].includes(id)) t.request=m.change.prompt;
    if (!t.kind) t.kind="production";
    return t;
  }
  // Match only a bounded set of known token sequences, preserving literal contents and operator boundaries.
  function tokens(source) {
    return JSON.stringify(source.match(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|[A-Za-z_$][\w$]*|\d+|[<>=!+*/%-]=|\+\+|--|&&|\|\||\S/g) || []);
  }
  function grade(t, response, bug) {
    const answer = response.trim();
    if (!answer || t.kind==="production" || t.kind==="exposure") return "unverified";
    if (t.id==="debug") return answer===bug ? "pass":"miss";
    if (t.id==="complete") {
      return [t.answer,...t.options].some(a=>tokens(a)===tokens(answer)) ? "pass" : "unverified";
    }
    const normalize = v=>v.replace(/^(java\.lang\.|java\.io\.)?(?=\w+Exception$)/,"");
    return normalize(answer)===normalize(t.answer) ? "pass":"miss";
  }
  function remediate(t, m, answer, bug) {
    const c=m.cases.find(c=>c.call===t.call);
    if(t.id==="debug"){
      if(answer==="clean")return "A matching return can hide a misleading comment, an invalid assertion or a missing rule. Compare each artefact against the brief.";
      if(bug==="clean")return "Try to make the claimed defect observable. Which specific required outcome is violated?";
      if(answer==="multiple")return "Isolate each proposed cause. Can you demonstrate two separate failures by holding one condition fixed?";
      if(answer==="test"||answer==="docs"||answer==="ambiguous")return "Separate what the brief specifies, what a test expects and what the implementation does. Which pair actually disagrees?";
      return m.diagnosis.hint;
    }
    if(t.id==="investigate") return "Draw a box on entry and remove it on return. Repeated loop iterations alone do not grow the stack.";
    if(c && c.actual!==c.expected && answer.trim()===String(t.id==="predict"?c.expected:c.actual))return "You found the "+(t.id==="predict"?"required result. Trace the supplied code instead.":"implementation result. Derive the assertion from the requirement.");
    if(t.id==="guard")return "Locate the invalid value in the brief. Name the exception type, without throw or parentheses.";
    return "Use the smallest neighbouring case. Check equality, zero and the first or last item where applicable. " + m.plan[0];
  }
  // Hash only identifies repeated exercises for conservative progress reporting.
  function fingerprint(value) {
    let h=2166136261;
    for (let i=0;i<value.length;i++) h=Math.imul(h^value.charCodeAt(i),16777619);
    return (h>>>0).toString(36);
  }
  return {steps,get,offer,grade,remediate,fingerprint};
});
