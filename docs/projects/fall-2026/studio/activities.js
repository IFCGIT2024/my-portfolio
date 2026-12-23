// One visible learning target at a time. Open products never receive a machine grade.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Activities = factory();
})(globalThis, function () {
  "use strict";
  const steps = [
    ["orient","read","Worked example","Follow the plan","Study the requirement, then match each step to a line. Which step changes at the nearest boundary?","worked"],
    ["plan","read","Plan the solution","Write the algorithm","Describe the input, output and smallest useful example. Write three short steps without Java syntax. Which change to the brief would force you to change a step?","brief"],
    ["contract","contracts","Read the contract","Predict the required outcome","Use only the requirement. What should this call return or throw? Enter a value or the exception class name.","brief"],
    ["document","contracts","Write Javadoc","Tell a caller what to expect","Write a summary, one @param per parameter, @return and any @throws. Separate what Java checks from what the method must validate. Include one example.","brief"],
    ["predict","trace","Predict a result","What will the code do?","Follow the source as written, even if it disagrees with the brief. Enter the returned value or the exception class name.","source"],
    ["investigate","trace","Investigate a trace","Count the live calls","How many frames are on the modelled stack at its deepest point for this call? Include the entry method. Count simultaneous frames, excluding library calls and the test harness.","source"],
    ["complete","build","Complete a method","Fill the gap","Replace the ▢ in the reference implementation. Enter only the missing Java fragment. Other valid solutions can be saved for review.","source"],
    ["recall","contracts","Recall Javadoc","Supply the missing tag","Enter the standard Javadoc block tag, including the @ sign.","brief"],
    ["guard","guard","Check a boundary","Name the failure","Read the signature and requirement. For this type-correct input, name the exception the contract requires. Explain why a value can pass the compiler and still fail a guard.","brief"],
    ["test","test","Design a test","Set the test oracle","Before seeing the implementation, give the outcome a JUnit assertion should expect for this call. Use a value or exception class name. Explain which fault this test could expose.","brief"],
    ["probe","test","Challenge your suite","Can your tests find the faults?","Choose inputs by filling in their required outcomes. Leave unused rows blank. Catch each hidden implementation fault and include an exception case. Try to use as few calls as possible.","brief"],
    ["junit","test","Write JUnit tests","Build a regression suite","Use the public API. Start with an ordinary case, a boundary and a rejected input. Then inspect the source and add a case that reaches a missed branch. Record an expected failure before editing production code.","edit"],
    ["debug","debug","Diagnose a fault","Locate the cause","Read the supplied artefacts. State a symptom, give two possible causes and propose an input that separates them. Inspect the cases to test your prediction. Which diagnosis best fits all the evidence?","source"],
    ["repair","debug","Repair and retest","Make a minimal repair","Reproduce a symptom before editing. Locate the earliest wrong state and isolate each cause. If the test or comment is wrong, repair that artefact. If the brief is incomplete, ask a precise question. Justify leaving sound code alone.","edit"],
    ["modify","build","Modify the behaviour","Change one rule","Before editing, write one failing test for the change. Preserve the rest of the contract.","edit"],
    ["create","build","Implement independently","Start from the public API","Use the brief to write a fresh implementation with the shown public signature. Write tests before opening the model. You may choose different algorithms and helpers.","edit"],
    ["design","design","Draw a class diagram","Map the collaborators","Build a compact UML dependency view of the supplied classes. Include roles, inheritance and interfaces. Explain the difference between a class dependency and two references to the same object. Justify what should be public. Evaluate one SOLID principle and a cost of applying it here.","diagram"],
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
    if (id==="guard"&&exception.length) {
      const c=selected(exception,seed);
      const invalid=m.call.split("(")[0]+"(new Object())";
      const items=[{call:invalid,role:"compile"},{call:c.call,role:"throw"},{call:selected(valid,seed).call,role:"return"}];
      if(seed%2)items.reverse();
      for(let i=0;i<seed%3;i++)items.push(items.shift());
      t.prompt="Which call fails to compile, which must throw, and which must return normally under the contract? Give three letters in that order, using each once. Assume imports, checked exception handling and any indicated test file are in place.";
      t.call=items.map((x,i)=>"ABC"[i]+" · "+x.call).join("\n");
      t.answer=["compile","throw","return"].map(k=>"ABC"[items.findIndex(x=>x.role===k)]).join("");
      t.why=invalid+" has no matching signature. "+c.call+" is type-correct and must throw "+c.expected+". "+c.why;
      t.kind="application";
    }
    if(id==="recall"){
      const tags=[
        ["a formal parameter and its meaning","@param","Follow the tag with the parameter name and the values it accepts."],
        ["what the caller receives on a normal return","@return","Describe the value, including its units and boundary cases."],
        ["an exception and the condition that triggers it","@throws","Include the exception class and its triggering condition. @exception is also valid."]
      ];
      const [part,answer,why]=tags[seed%tags.length];
      t.prompt+=" Which tag documents "+part+" for "+m.call.split("(")[0]+"?";
      t.answer=answer;t.kind="recall";t.why=why;
    }
    if (id==="probe") t.kind="application";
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
    if (t.id==="guard"&&t.kind==="application") return answer.toUpperCase().replace(/[ ,]+/g,"")===t.answer?"pass":"miss";
    if (t.id==="recall"&&answer==="@exception"&&t.answer==="@throws")return "pass";
    if (t.id==="debug") return answer===bug ? "pass":"miss";
    if (t.id==="complete") {
      return [t.answer,...t.options].some(a=>tokens(a)===tokens(answer)) ? "pass" : "unverified";
    }
    const normalize = v=>({"java.lang.IllegalArgumentException":"IllegalArgumentException","java.io.IOException":"IOException"})[v]||v;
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
    if(t.id==="recall")return "Think of the block tags in the comment immediately above a method. Use the singular form and include @.";
    if(t.id==="guard")return "Check argument types and arity first. Then test the legal calls against the allowed values.";
    return "Use the smallest neighbouring case. Check equality, zero and the first or last item where applicable. " + m.plan[0];
  }
  // Hash only identifies repeated exercises for conservative progress reporting.
  function fingerprint(value) {
    let h=2166136261;
    for (let i=0;i<value.length;i++) h=Math.imul(h^value.charCodeAt(i),16777619);
    return (h>>>0).toString(36);
  }
  // Compare observable results at the same call. Cases may be ordered differently by each mutant.
  function matrix(model,engine,cfg,info) {
    const variants=info.bugs.filter(b=>!["clean","multiple","ambiguous","test","docs"].includes(b.id))
      .map(b=>({...b,cases:engine.make({...cfg,bug:b.id}).cases}));
    const rows=model.cases.map(c=>({...c,kills:variants.filter(v=>v.cases.some(r=>r.call===c.call&&r.actual!==c.expected&&r.expected===c.expected)).map(v=>v.id)}))
      .sort((a,b)=>a.call<b.call?-1:a.call>b.call?1:0);
    const targets=variants.filter(b=>rows.some(r=>r.kills.includes(b.id)));
    return {rows,targets};
  }
  function challenge({rows,targets},answers) {
    const used=rows.filter((_,i)=>answers[i]?.trim());
    const incorrect=rows.filter((row,i)=>answers[i]?.trim()&&grade({answer:row.expected},answers[i])!=="pass");
    const valid=used.filter(row=>!incorrect.includes(row));
    const missed=targets.filter(b=>!valid.some(row=>row.kills.includes(b.id)));
    const rejected=valid.some(row=>/Exception$/.test(row.expected));
    return {used,incorrect,missed,rejected,pass:rejected&&!missed.length&&!incorrect.length&&targets.length>0};
  }
  return {steps,get,offer,grade,remediate,fingerprint,matrix,challenge};
});
