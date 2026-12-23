(function (root, make) {
  if (typeof module === "object" && module.exports) {
    module.exports = make(require("./java-drills-core.js"), require("./java-drills-questions.js"));
  } else root.JavaTasks = make(root.JavaDrills, root.JavaQuestions);
})(globalThis, function (D, Questions) {
  "use strict";
  function build(p) {
    const tasks = [];
    const {trace, values, diagnosis: d, bug, line, result} = p;
    const pick = (items, delta = 0) => D.shuffle(items, D.random(p.seed + delta));
    function add(group, id, title, view, prompt, choices, hint, explanation, extra = {}) {
      tasks.push({group, id, title, view, prompt, choices, answer: 0, hint, explanation, ...extra});
    }
    function numbers(value, others) {
      return [...new Set([value, ...others, value + 1, value - 1, value + 2])].slice(0,4).map(String);
    }
    const others = Object.keys(D.bugs).filter(k => k !== bug && D.availableBugs(p).includes(k));
    const kinds = [bug, ...pick(others, 19).slice(0,3)].map(k => D.bugs[k]);
    const debugHint = bug === "naming" ? "Check whether each name describes the value it stores."
      : "Compare the parameter check, the first iteration and the running total with the written rule.";
    add("Debugging", "bug", "Name the bug", "bug",
      "Which issue best explains the code’s behaviour or naming?", kinds, debugHint, d.reason);
    const locations = [...new Set([line.guard, line.loop, line.initial, line.predicate, line.compare + (bug === "early" && p.methods === 2 ? 1 : 0),
      line.update, line.return + (bug === "early" ? 1 : 0)])].filter(n => n !== d.line);
    add("Debugging", "line", "Find the line", "bug",
      "Which line needs a fix? For a misleading name, choose its declaration.",
      [d.line, ...pick(locations, 9).slice(0,3)].map(n => "Line " + n), debugHint, d.reason);
    const ex = p.witness || p.tests[5];
    add("Debugging", "actual", "Trace the defect", "bug",
      "What does this version actually return or throw?", numbers(ex.bugResult,
        [ex.result, p.start, p.start + 1, "IllegalArgumentException", "NullPointerException", -1, 0]),
      "Run the shown code literally, even if the brief says something different.",
      d.reason, {snippet: ex.call});
    const compare = p.lines[line.compare - 1].trim();
    const blank = p.lines.slice();
    blank[line.compare - 1] = blank[line.compare - 1].match(/^ */)[0] + "▢";
    add("Debugging", "complete", "Complete the code", "blank",
      "Which line completes the method so it meets the brief?",
      [compare, ...[">",">=","<","<="].filter(op => op !== p.op).map(op =>
        compare.replace(" " + p.op + " ", " " + op + " "))],
      "Test a value just below, exactly at and just above " + p.limit + ".",
      "The first comparison must use " + p.op + ". At " + p.limit + ", the decision is " +
        p.op.includes("=") + ".", {source: blank.join("\n")});

    const passes = trace.map(t => t.pass);
    const outcomes = passes.map(b => b ? "T" : "F").join(" → ");
    const order = trace.map(t => t.value).join(", ");
    const totals = trace.map(t => t.after).join(" → ");
    const traceNote = "Visit " + order + ". The decisions are " + outcomes + ". Starting at " +
      p.start + ", the running totals are " + totals + ".";
    add("Tracing", "output", "Predict the return", "code", "What value does this call return?",
      numbers(result, [trace.at(-2).after, p.start, values.length, result + 1]),
      "Mark the values that pass, then update " + p.total + " in loop order.", traceNote, {snippet: p.call});
    add("Tracing", "trace", "Trace each step", "code",
      "For each visit, choose the inner if outcome and enter " + p.total + " after the update.",
      [], "Start at " + p.start + ". A false condition can still change the total if there is an else.",
      traceNote, {kind: "trace", snippet: p.call});
    const paths = [outcomes, ...[0, 1, passes.length - 1].map(i => passes.map((b,j) =>
      (j === i ? !b : b) ? "T" : "F").join(" → "))];
    add("Tracing", "path", "Follow the path", "code",
      "Which sequence of true (T) and false (F) outcomes does the if on line " + line.if + " produce?",
      paths, "Read the loop direction before evaluating the comparison.", traceNote, {snippet: p.call});
    add("Tracing", "branch", "Identify a branch", "code",
      "Which option describes one branch of the if on line " + line.if + "?",
      ["The route taken when its condition is true", "The entire method from entry to return",
        "The number of times the loop runs", "The current value of " + p.total],
      "A decision chooses between possible next steps.",
      "The true branch enters the body on line " + line.award + ". The false branch " +
       (p.penalty ? "runs the else block." : "skips that body, even without an explicit else."));
    const n = values.length;
    add("Tracing", "count", "Count possible paths", "code",
      "For any non-null array of length " + n + ", how many distinct T/F sequences can the if on line " +
      line.if + " produce? Count one decision per visit. Ignore internal comparisons and loop checks.",
      numbers(2**n, [n, 2*n, 2, n+1]), "Each position can independently pass or fail.",
      "There are two choices per element and " + n + " elements. Both outcomes are possible, for example with " +
      trace.find(t => t.pass).value + " and " + trace.find(t => !t.pass).value +
      ". That gives 2^" + n + " = " + 2**n + " sequences. One specific input follows just one.");
    const pass = trace.find(t => t.pass).value, fail = trace.find(t => !t.pass).value;
    add("Testing", "coverage", "Cover both branches", "code",
      "Which single input takes both outcomes of the if on line " + line.if + "?",
      [[pass,fail],[pass,pass],[fail,fail],[]].map(v => "new int[]{" + v.join(", ") + "}"),
      "Use one value that meets the condition and one that fails it.",
      pass + " passes and " + fail + " fails. This covers both outcomes of this decision, but says nothing about the null guard.");
    const base = Questions.build(p);
    const match = {group:"Contracts", id:"match", title:"Match the tags", view:"code", kind:"match",
      prompt:"Match each description to its Javadoc tag.", choices:[], answer:0,
      pairs:[p.paramDoc, p.returnDoc, p.throwsDoc].map(tag => [tag.split(" ")[0],tag.slice(tag.indexOf(" ")+1)]),
      hint:"Separate caller input, normal result and exceptional exit.",
      explanation:"@param documents the input. @return describes the normal result. @throws names the exception and its cause."};
    return [...tasks.filter(t => t.group !== "Testing"), ...base.filter(q => q.group === "Contracts"),
      match, ...tasks.filter(t => t.group === "Testing"), ...base.filter(q => q.group !== "Contracts")];
  }
  function choices(q, seed) {
    const hash = Array.from(q.id).reduce((x,c) => Math.imul(x,31) + c.charCodeAt(0),seed);
    const order = D.shuffle(q.choices.map((_, i) => i), D.random(hash));
    return order.map(i => ({text:q.choices[i], correct:i === q.answer}));
  }
  return {build, choices};
});
