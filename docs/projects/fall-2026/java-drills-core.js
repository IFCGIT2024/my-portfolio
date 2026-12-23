// A small Java grammar. Pick a specification once, then render or evaluate it.
// A mutation changes a single decision in that specification, never the contract.
(function (root, build) {
  const api = build();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.JavaDrills = api;
})(globalThis, function () {
  "use strict";

  const contexts = [
    ["rounds", "round scores", "scoreRounds", "score", "points"],
    ["orders", "order amounts", "scoreOrders", "amount", "credits"],
    ["trips", "trip distances", "scoreTrips", "distance", "points"],
    ["batches", "batch sizes", "rateBatches", "size", "total"],
    ["readings", "sensor readings", "scoreReadings", "reading", "total"],
    ["sessions", "session lengths", "scoreSessions", "minutes", "credits"],
    ["deliveries", "delivery times", "scoreDeliveries", "duration", "points"],
    ["books", "book page counts", "scoreBooks", "pages", "credits"]
  ];
  const loops = { for: "for", each: "enhanced for", while: "while", do: "do-while" };
  const operations = {
    count: "Count", sum: "Sum", scale: "Multiply", divide: "Integer division",
    mod: "Remainder", square: "Square"
  };
  const bugs = {
    boundary: "Off-by-one comparison", direction: "Reversed comparison",
    initial: "Wrong starting value", subtract: "Subtraction instead of addition",
    reset: "Overwrite instead of accumulate", argument: "Repeated argument",
    guard: "Reversed null check", naming: "Misleading variable name",
    early: "Premature loop exit", skipped: "Skipped end element"
  };
  const flip = { ">=": ">", ">": ">=", "<=": "<", "<": "<=" };
  const reverse = { ">=": "<=", ">": "<", "<=": ">=", "<": ">" };
  const words = { ">=": "at least", ">": "greater than", "<=": "at most", "<": "less than" };
  const compare = {
    ">=": (v, n) => v >= n, ">": (v, n) => v > n,
    "<=": (v, n) => v <= n, "<": (v, n) => v < n
  };

  function random(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ (state >>> 15), 1 | state);
      x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(items, rng) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  const keys = Object.keys;
  function specification(options) {
    const seed = options.seed >>> 0, rng = random(seed);
    const pick = list => list[Math.floor(rng() * list.length)];
    // A fixed setting consumes the same draw as a mixed one, so pinning
    // a generated option leaves the remaining decisions reproducible.
    function choose(value, choices, preferred = choices) {
      const fallback = pick(preferred);
      return choices.includes(value) ? value : fallback;
    }
    const level = choose(options.level, ["easy", "medium", "hard"], ["easy"]);
    const easy = level === "easy", hard = level === "hard";
    const loop = choose(options.loop, keys(loops), easy ? ["each", "for"] : keys(loops));
    const variables = choose(+options.variables, [1,2,3,4,5,6], easy ? [1,2,3] : hard ? [3,4,5,6] : [2,3,4]);
    const methods = choose(+options.methods, [1,2], easy ? [1,1,2] : hard ? [2] : [1,2]);
    const operation = choose(options.operation, keys(operations),
      easy ? ["count","sum"] : hard ? ["scale","divide","mod","square"] : keys(operations));
    const [param, paramDescription, name, item, total] = pick(contexts);
    const op = pick(easy ? [">=", "<="] : keys(words));
    let limit = pick(easy ? [6,7,8,9,10] : [7,9,12,15,18,20,25,30,40,50,60]);
    const factor = pick([2,3,4,5]);
    // Crossing equality must change the result even with integer arithmetic.
    if (operation === "mod" && limit % factor === 0) limit++;
    const upper = op[0] === ">";
    const second = hard ? limit + (upper ? 1 : -1) * pick([3,4,5,6]) : null;
    const secondOp = upper ? "<=" : ">=";
    const penalty = easy ? 0 : hard ? pick([1,2,3,4]) : pick([0,1,2]);
    const start = easy ? 0 : pick([0,2,3,5,10]);
    const backwards = !easy && loop !== "each" && pick([true,false]);
    const length = easy ? 4 : hard ? pick([5,6,7]) : pick([4,5]);
    return {seed, level, loop, variables, methods, operation, param, paramDescription,
      name, item, total, op, limit, second, secondOp, factor, penalty, start, backwards,
      length, helper: "qualifies", fault: null};
  }
  function availableBugs(p) {
    return keys(bugs).filter(key => {
      if (key === "argument") return p.methods === 2;
      if (key === "skipped") return p.loop === "for" || p.loop === "while";
      return true;
    });
  }
  function mutate(p, fault) {
    if (!availableBugs(p).includes(fault)) throw new Error("Incompatible bug: " + fault);
    const m = {...p, fault};
    if (fault === "boundary") m.op = flip[p.op];
    if (fault === "direction") m.op = reverse[p.op];
    if (fault === "initial") m.start++;
    if (fault === "naming") m.total = "maximum";
    return m;
  }

  // Each production pairs the Java expression with its meaning and evaluation.
  function award(p, v) {
    const f = p.factor;
    switch (p.operation) {
      case "count": return ["1", "1", () => 1];
      case "sum": return [v, "the value", n => n];
      case "scale": return [v + " * " + f, f + " times the value", n => Math.imul(n, f)];
      case "divide": return [v + " / " + f, "the value divided by " + f + " (truncate toward zero)", n => Math.trunc(n / f)];
      case "mod": return [v + " % " + f, "the Java remainder of the value divided by " + f, n => n % f];
      case "square": return [v + " * " + v, "the square of the value", n => Math.imul(n,n)];
    }
  }
  function condition(p, value, cutoff) {
    return value + " " + p.op + " " + cutoff +
      (p.second === null ? "" : " && " + value + " " + p.secondOp + " " + p.second);
  }
  function describe(p) {
    const range = words[p.op] + " " + p.limit +
      (p.second === null ? "" : " and " + words[p.secondOp] + " " + p.second);
    const rule = "Start at " + p.start + ". For each value " + range + ", add " + award(p, "value")[1] +
      ". " + (p.penalty ? "Subtract " + p.penalty + " for each other value." : "Ignore all other values.");
    const brief = "Calculate a total from the " + p.paramDescription + ". " + rule +
      " Return the total. Throw IllegalArgumentException for a null array.";
    const paramDoc = "@param " + p.param + " the " + p.paramDescription + ", possibly empty";
    const returnDoc = "@return the final total. " + rule;
    const throwsDoc = "@throws IllegalArgumentException if " + p.param + " is null";
    const doc = ["/**", " * Scores the " + p.paramDescription + " without changing them.",
      " * " + paramDoc, " * " + returnDoc, " * " + throwsDoc, " */"].join("\n");
    return {brief, paramDoc, returnDoc, throwsDoc, doc};
  }
  const header = p => "public static int " + p.name + "(int[] " + p.param + ")";
  function render(p) {
    const lines = [], line = {};
    const emit = (indent, code, tag) => {
      lines.push("    ".repeat(indent) + code);
      if (tag) line[tag] = lines.length;
    };
    const {param: a, item, total, loop, variables: n, backwards: back, fault} = p;
    const cutoff = n >= 2 ? "cutoff" : String(p.limit);
    const raw = loop === "each" ? (n >= 3 ? "entry" : item) : a + "[i]";
    const value = n >= 3 ? item : raw;
    const step = back ? "i--" : "i++";
    const first = back ? a + ".length - 1" : "0";
    const end = fault === "skipped" ? (back ? "i > 0" : "i < " + a + ".length - 1") :
      (back ? "i >= 0" : "i < " + a + ".length");
    emit(0, header(p) + " {");
    emit(1, "if (" + a + (fault === "guard" ? " != " : " == ") + "null) {", "guard");
    emit(2, "throw new IllegalArgumentException();");
    emit(1, "}");
    emit(1, "int " + total + " = " + p.start + ";", "initial");
    if (n >= 2) emit(1, "int cutoff = " + p.limit + ";");
    if (loop === "do") emit(1, "if (" + a + ".length == 0) return " + total + ";", "empty");
    if (loop === "while" || loop === "do") emit(1, "int i = " + first + ";");
    const opener = {
      for: "for (int i = " + first + "; " + end + "; " + step + ") {",
      each: "for (int " + raw + " : " + a + ") {",
      while: "while (" + end + ") {",
      do: "do {"
    };
    emit(1, opener[loop], "loop");
    if (n >= 3) emit(2, "int " + item + " = " + raw + ";");
    const predicate = p.methods === 2
      ? "qualifies(" + value + ", " + (fault === "argument" ? value : cutoff) + ")"
      : condition(p, value, cutoff);
    if (n >= 4) emit(2, "boolean matches = " + predicate + ";", "predicate");
    if (n >= 5) emit(2, "int change = 0;");
    emit(2, "if (" + (n >= 4 ? "matches" : predicate) + ") {", "if");
    if (n < 4) line.predicate = line.if;
    const sign = fault === "subtract" ? " - " : fault === "reset" ? "" : " + ";
    const update = x => total + (fault === "subtract" ? " -= " : fault === "reset" ? " = " : " += ") + x + ";";
    const expression = award(p, value)[0];
    emit(3, n >= 5 ? "change = " + expression + ";" : update(expression), "award");
    if (p.penalty) {
      emit(2, "} else {");
      emit(3, n >= 5 ? "change = -" + p.penalty + ";" : total + " -= " + p.penalty + ";", "penalty");
    }
    emit(2, "}");
    if (n === 5) emit(2, update("change"), "update");
    if (n === 6) {
      emit(2, "int nextTotal = " + (sign ? total + sign : "") + "change;", "update");
      emit(2, total + " = nextTotal;");
    }
    if (n < 5) line.update = line.award;
    if (loop === "while" || loop === "do") emit(2, step + ";");
    if (fault === "early") emit(2, "break;", "early");
    emit(1, loop === "do" ? "} while (" + end + ");" : "}", "end");
    emit(1, "return " + total + ";", "return");
    emit(0, "}");
    if (p.methods === 2) {
      emit(0, "");
      emit(0, "private static boolean qualifies(int value, int cutoff) {", "helper");
      emit(1, "return " + condition(p, "value", "cutoff") + ";", "compare");
      emit(0, "}");
    } else line.compare = line.predicate;
    return {code: lines.join("\n"), lines, line};
  }

  function execute(p, values) {
    const trace = [];
    if ((values === null) !== (p.fault === "guard")) return {trace, result: "IllegalArgumentException"};
    if (values === null) return {trace, result: "NullPointerException"};
    let result = p.start;
    const indices = values.map((_, i) => i);
    if (p.backwards) indices.reverse();
    if (p.fault === "skipped") indices.pop();
    const earn = award(p, "value")[2];
    for (const index of indices) {
      const value = values[index], before = result;
      const cutoff = p.fault === "argument" ? value : p.limit;
      const first = compare[p.op](value, cutoff);
      const second = p.second === null || !first ? null : compare[p.secondOp](value, p.second);
      const pass = first && second !== false;
      const change = pass ? earn(value) : -p.penalty;
      if (pass || p.variables >= 5) {
        if (p.fault === "reset") result = change | 0;
        else result = (result + (p.fault === "subtract" ? -change : change)) | 0;
      } else result = (result + change) | 0;
      trace.push({index, value, before, first, second, pass, change, after: result});
      if (p.fault === "early") break;
    }
    return {result, trace};
  }
  function invocation(p, values) {
    return p.name + "(" + (values === null ? "null" : "new int[]{" + values.join(", ") + "}") + ")";
  }
  function diagnostic(p, m, good, bad) {
    const [tag, reason] = {
      boundary: ["compare", "Equality at " + p.limit + " goes down the wrong branch. Use " + p.op + " to match the rule."],
      direction: ["compare", "The comparison points the wrong way. The rule says " + words[p.op] + " " + p.limit + "."],
      initial: ["initial", "Even the empty array must return " + p.start + ". The starting value is one too high."],
      subtract: ["update", "The update subtracts a contribution that should be added."],
      reset: ["update", "Assignment discards the running total. Include the old total in the update."],
      argument: ["predicate", "The second argument must be the cutoff (" + p.limit + "). Passing the current value twice makes the helper compare it with itself."],
      guard: ["guard", "The guard rejects valid arrays. Only a null reference should trigger IllegalArgumentException."],
      naming: ["initial", "The variable accumulates a total. Calling it maximum suggests a largest value. Rename all its uses to " + p.total + ". This change preserves behaviour."],
      early: ["early", "The unconditional break stops after one element. Remove it so the loop processes the rest."],
      skipped: ["loop", "The loop stops one element early and misses " + (p.backwards ? "index 0." : "the last index.")]
    }[m.fault];
    return {tag, reason, line: bad.line[tag], broken: bad.lines[bad.line[tag]-1].trim(),
      fix: tag === "early" ? "Remove break;" : good.lines[good.line[tag]-1].trim()};
  }

  function generate(options = {}) {
    const p = specification(options);
    const rng = random(p.seed ^ 0xac148f1);
    const allowed = availableBugs(p);
    const sampled = allowed[Math.floor(rng() * allowed.length)];
    const fault = allowed.includes(options.bug) ? options.bug : sampled;
    const m = mutate(p, fault), good = render(p), bad = render(m);
    const limit = p.limit, dir = p.op[0] === ">" ? 1 : -1;
    // The unmodified method and its trace do not depend on the chosen mutation.
    const data = [limit, limit + dir, limit - dir];
    if (p.second !== null) data.push(p.second + dir);
    while (data.length < p.length) data.push(limit + Math.floor(rng()*11)-5);
    const values = shuffle(data, rng);
    const original = execute(p, values);
    const changed = execute(m, values);
    const tests = [null, [], [limit], [limit-1], [limit+1], values, [limit-1, limit+1],
      [limit+1, limit-1], [limit+dir,limit+dir]];
    if (p.second !== null) tests.push([p.second], [p.second + dir]);
    const examples = tests.map(input => ({input, call: invocation(p,input), result: execute(p,input).result,
      bugResult: execute(m,input).result}));
    // A defect can be masked by cancellation on the main input. Search for
    // a short, concrete counterexample, including repeated values and pairs.
    let witness = examples.find(t => t.result !== t.bugResult);
    if (!witness && fault !== "naming") {
      for (let x = limit - 5; x <= limit + 5; x++) {
        const input = [x, x], result = execute(p,input).result, bugResult = execute(m,input).result;
        if (result !== bugResult) {
          witness = {input, call: invocation(p,input), result, bugResult};
          examples.push(witness);
          break;
        }
      }
      if (!witness) throw new Error("No counterexample for " + fault);
    }
    const alt = describe({...p, op: flip[p.op]});
    return {...p, ...describe(p), ...good, ...original, altBrief: alt.brief, altReturnDoc: alt.returnDoc,
      signature: header(p), values, call: invocation(p,values), tests: examples,
      witness, bug: fault, bugCode: bad.code, bugResult: changed.result, bugTrace: changed.trace,
      diagnosis: diagnostic(p,m,good,bad)};
  }
  return {generate, specification, render, execute, mutate, availableBugs, random, shuffle, loops, operations, bugs};
});
