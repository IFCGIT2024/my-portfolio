// Typed, finite Java subset. Only generated ASTs enter the interpreter.
// This is neither a parser nor an execution service for learner submissions.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Foundations = api;
})(globalThis, function () {
  "use strict";

  const labels = {
    boundary: "Off-by-one comparison", skip: "Skip the final item",
    reset: "Overwrite the running count", operator: "Wrong arithmetic operator",
    argument: "Repeated argument", direction: "Reversed comparison",
    base: "Wrong base case", step: "Wrong recursive step", clean: "Correct implementation"
  };
  const families = [
    ["arithmetic", "Packing costs", "Whole groups, remainders and integer arithmetic", "operator","argument"],
    ["conditional", "Entry rules", "Boolean decisions at a threshold", "boundary","direction","argument"],
    ["array", "Sensor samples", "Filter an array without changing its contents", "boundary","skip","reset"],
    ["string", "Text scan", "Index a string and compare characters", "boundary","skip","reset"],
    ["collection", "Word list", "Inspect the lengths of items in a List", "boundary","skip","reset"],
    ["recursion", "Reduction rounds", "Trace the base case and unwind recursive calls", "base","step"]
  ].map(([id,title,description,...bugs]) => ({
    id, title, description, bugs: bugs.map(id => ({ id, title:labels[id] }))
  }));

  function check(condition, message = "Unsupported program") {
    if (!condition) throw new TypeError(message);
  }
  const I = "int", B = "boolean", A = "int[]", S = "String", L = "List<String>", C = "char";
  const variable = (name,type = I) => ({ tag:"var", type, name });
  const literal = (value,type = I) => ({ tag:"literal", type, value });
  const n = x => typeof x === "number" ? literal(x) : x;
  function binary(left, op, right) {
    left = n(left);
    right = n(right);
    const arithmetic = ["+","-","*","/","%"].includes(op);
    const valid = arithmetic ? left.type === I :
      op === "&&" ? left.type === B :
      ["<","<=",">",">=","=="].includes(op) && [C,I].includes(left.type);
    check(valid && left.type === right.type, "Bad operand types");
    return { tag:"binary", type:arithmetic ? I : B, left, op, right };
  }
  function access(seq, index) {
    check([A,L,S].includes(seq.type) && (!index || index.type === I));
    const type = index ? ({ [A]:I, [L]:S, [S]:C })[seq.type] : I;
    return { tag:index ? "item" : "length", type, seq, index };
  }
  const isNull = x => {
    check([A,L,S].includes(x.type));
    return { tag:"null", type:B, x };
  };
  const method = (name, type, ...params) => ({ name, type, params });
  function call(fn,...args) {
    args = args.map(n);
    check(args.length === fn.params.length && fn.params.every((p,i) => p.type === args[i].type));
    return { tag:"call", type:fn.type, name:fn.name, args };
  }
  const set = (x,expr,declare = false) => {
    check(x.tag === "var" && x.type === n(expr).type);
    return { tag:"set", x, expr:n(expr), declare };
  };
  const branch = (expr,...body) => {
    check(expr.type === B);
    return { tag:"if",expr,body };
  };
  const loop = (expr,...body) => ({...branch(expr,...body),tag:"while"});
  const ret = expr => ({ tag:"return", expr:n(expr) });
  const invalid = {tag:"throw"};
  // Attach typed edits to the reference tree. Only the selected edit is applied.
  function site(original, edits) {
    check(Object.values(edits).every(replacement => replacement.type === original.type));
    return { ...original, edits };
  }
  function materialize(tree, bug) {
    let count = 0;
    function walk(node) {
      if (Array.isArray(node)) return node.map(walk);
      if (!node || typeof node !== "object") return node;
      const { edits, ...value } = node;
      if (edits && Object.hasOwn(edits, bug)) { count++; return walk(edits[bug]); }
      return Object.fromEntries(Object.entries(value).map(([k,v]) => [k,walk(v)]));
    }
    const result = walk(tree);
    check(count === (bug === "clean" ? 0 : 1), "Mutation must target exactly one node");
    return result;
  }

  function java(x) {
    switch (x.tag) {
      case "var": return x.name;
      case "literal": return x.type === C ? "'" + x.value + "'" : String(x.value);
      case "binary": return "(" + java(x.left) + " " + x.op + " " + java(x.right) + ")";
      case "null": return "(" + java(x.x) + " == null)";
      case "call": return x.name + "(" + x.args.map(java).join(", ") + ")";
      case "length": return java(x.seq) + ({ [A]:".length", [S]:".length()", [L]:".size()" })[x.seq.type];
      case "item": return java(x.seq) + ({ [A]:"[" + java(x.index) + "]",
        [S]:".charAt(" + java(x.index) + ")", [L]:".get(" + java(x.index) + ")" })[x.seq.type];
      default: throw new Error("Invalid expression");
    }
  }
  const simple = x => ["binary","null"].includes(x.tag) ? java(x).slice(1,-1) : java(x);
  function render(model, methods) {
    const imported = model.family === "collection" ? "import java.util.List;\n\n" : "";
    const lines = [imported + "public final class " + model.cls + " {"];
    function block(statements, type, pad = "        ") {
      for (const st of statements) {
        switch (st.tag) {
          case "if": case "while":
            lines.push(pad + st.tag + " (" + simple(st.expr) + ") {");
            block(st.body,type,pad + "    ");
            lines.push(pad + "}");
            break;
          case "throw": lines.push(pad + "throw new IllegalArgumentException();"); break;
          case "set": lines.push(pad + (st.declare ? st.x.type + " " : "") + st.x.name + " = " + simple(st.expr) + ";"); break;
          case "return":
            check(type === st.expr.type);
            lines.push(pad + "return " + simple(st.expr) + ";");
            break;
          default: throw new Error("Invalid statement");
        }
      }
    }
    methods.forEach((m,i) => {
      if (!i) lines.push("    /**","     * " + model.rule,
        ...m.params.map((p,k) => "     * @param " + p.name + " " + model.params[k]),
        "     * @return " + model.result, "     * @throws IllegalArgumentException " + model.error, "     */");
      else lines.push("");
      lines.push("    " + (i ? "private" : "public") + " static " + m.type + " " + m.name +
        "(" + m.params.map(p => p.type + " " + p.name).join(", ") + ") {");
      block(m.body,m.type);
      lines.push("    }");
    });
    return lines.concat("}").join("\n");
  }

  function execute(methods, args) {
    const trace = [], stack = [];
    const thrown = "IllegalArgumentException";
    function invoke(m, values) {
      const vars = Object.fromEntries(m.params.map((p,i) => [p.name,values[i]]));
      stack.push(m.name + "(" + values.map(v => JSON.stringify(v)).join(", ") + ")");
      function record(step, extras = {}) {
        check(trace.length < 500, "Trace limit exceeded");
        trace.push({step,stack:[...stack],vars:{...vars,...extras}});
      }
      function value(x) {
        switch (x.tag) {
          case "var": check(Object.hasOwn(vars,x.name)); return vars[x.name];
          case "literal": return x.value;
          case "length": return value(x.seq).length;
          case "item": {
            const item = value(x.seq)[value(x.index)];
            check(item !== undefined);
            return item;
          }
          case "null": return value(x.x) === null;
          case "call": return invoke(methods.find(f => f.name === x.name), x.args.map(value));
          case "binary": {
            const a = value(x.left);
            if (x.op === "&&") return a && value(x.right);
            const b = value(x.right);
            switch (x.op) {
              case "+": return (a + b) | 0;
              case "-": return (a - b) | 0;
              case "*": return Math.imul(a,b);
              case "/": check(b !== 0); return Math.trunc(a / b) | 0;
              case "%": check(b !== 0); return (a % b) | 0;
              case "<=": return a <= b;
              case ">=": return a >= b;
              case "==": return a === b;
              case "<": return a < b;
              case ">": return a > b;
            }
          }
        }
        throw new Error("Unsupported expression");
      }
      function run(statements) {
        for (const st of statements) {
          if (st.tag === "throw") {
            record("Throw " + thrown, {exception:thrown});
            throw thrown;
          }
          const expression = simple(st.expr);
          if (st.tag === "return") {
            const result = value(st.expr);
            record("Return " + expression + " → " + result, {result});
            return result;
          }
          if (st.tag === "set") {
            check(st.declare !== Object.hasOwn(vars,st.x.name));
            vars[st.x.name] = value(st.expr);
            record(st.x.name + " = " + expression + " → " + vars[st.x.name]);
          } else {
            do {
              const pass = value(st.expr);
              record(st.tag + " (" + expression + ") → " + pass, {condition:pass});
              if (!pass) break;
              const result = run(st.body);
              if (result !== undefined) return result;
            } while (st.tag === "while");
          }
        }
      }
      record("Enter " + m.name);
      const result = run(m.body);
      check(result !== undefined, "Missing return");
      stack.pop();
      return result;
    }
    try { return {out:String(invoke(methods[0],args)),trace}; }
    catch (e) { if (e !== thrown) throw e; return {out:thrown, trace}; }
  }

  function threshold(left, right, upper, allowDirection) {
    return site(binary(left, upper ? ">=" : "<=", right), {
      boundary:binary(left, upper ? ">" : "<", right),
      ...(allowDirection && {direction:binary(left, upper ? "<=" : ">=", right)})
    });
  }
  function split(entry, names, params, expression, depth) {
    // Preserve behaviour when practising navigation across method boundaries.
    let rest = [];
    for (let i=depth-2; i>=0; i--) {
      const helper = method(names[i], expression.type, ...params);
      helper.body = [ret(expression)];
      rest.unshift(helper);
      expression = call(helper, ...params);
    }
    entry.body.push(ret(expression));
    return [entry,...rest];
  }
  function numbers(family, depth, size, pick) {
    const arithmetic = family === "arithmetic", upper = pick([true,false]);
    const limit = pick([2,3,4,5,6,7,8,9]);
    const a = variable(arithmetic ? "boxes" : "age");
    const b = variable(arithmetic ? "perBox" : "limit");
    const entry = method(arithmetic ? "fullPacks" : "eligible",arithmetic ? I : B,a,b);
    entry.body = [branch(binary(a,"<",0),invalid),branch(binary(b,"<",0),invalid)];
    const second = site(b,{argument:a});
    const units = binary(a,"*",second);
    const rule = arithmetic ?
      site(binary(units,"/",limit),{operator:binary(units,"%",limit)}) :
      threshold(a,second,upper,true);
    const result = arithmetic ? `the number of complete packs of ${limit} items` :
      "true when age is " + (upper ? "at least" : "at most") + " limit, otherwise false";
    const action = arithmetic ? `Multiply the box count by the number of items per box. Return ${result}. Ignore leftovers. Assume the item total fits in an int.` :
      `Return ${result}.`;
    const error = "if either input is negative";
    const methods = split(entry,[arithmetic ? "packCount" : "checkAge"],[a,b],rule,Math.min(2,depth));
    if (depth === 3) {
      const value = variable("value");
      const negative = method("negative",B,value);
      negative.body = [ret(binary(value,"<",0))];
      entry.body[0] = branch(call(negative,a),invalid);
      entry.body[1] = branch(call(negative,b),invalid);
      methods.push(negative);
    }
    const sample = limit * (size+1);
    const edge = upper ? Math.max(0,limit - size) : limit + size;
    return {
      methods, cls:arithmetic ? "Packing" : "Entry", rule:action,result,error,
      summary:arithmetic ? "How many full packs can you fill from uniform boxes?" : "Decide who may enter an age-restricted session.",
      params:arithmetic ? ["number of boxes","items in each box"] : ["age of the visitor","inclusive age cutoff"],
      constraint:"",
      plan:["Reject either negative input.",...(arithmetic ?
        ["Multiply boxes by perBox.",`Divide the product by ${limit} using integer division. The quotient counts full packs.`] :
        [`Compare age with limit. Include equality and the ${upper ? "higher" : "lower"} side.`, "Return the boolean directly."])],
      completion:simple(rule), alternatives:arithmetic ? [`(perBox * boxes) / ${limit}`] : [upper ? "limit <= age" : "limit >= age"],
      scenarios:arithmetic ? [
        [[sample,limit-1],"A multiple with different arguments separates the quotient from the remainder."],
        [[1,limit-1],"One item short of the first pack."], [[1,limit],"Exactly one pack."],
        [[0,4],"No boxes gives no packs."],[[3,0],"Empty boxes."],
        [[-1,3],"Reject negative box count."],[[2,-1],"Reject negative contents."]] :
        [[[limit,limit],"Equality belongs to the allowed interval."],[[edge,limit],"An ineligible visitor tests rejection."],
          [[limit-1,limit],"Immediately below the cutoff."],[[limit+1,limit],"Immediately above the cutoff."],
          [[-1,limit],"Reject negative age."],[[limit,-1],"Reject negative cutoff."]],
      faults:{
        operator:["The remainder counts leftover items. It discards every full group.",`Use integer division by ${limit}.`,"Try a total that fills a pack exactly."],
        argument:[`The computation uses ${a.name} twice. Changes to ${b.name} disappear.`,`Restore ${b.name} as the right operand.`,"Hold the first input fixed and change only the second."],
        boundary:["Strict comparison excludes equality.","Include equality in the cutoff.","Try both arguments equal."],
        direction:["The comparison accepts the opposite side of the cutoff.",`Use ${upper ? ">=" : "<="} to select the required side.`,"Compare both neighbours of the cutoff."]
      },
      change:arithmetic ?
        {prompt:"Now return the number of packs required to hold all the items, even a partly filled final pack.",rubric:["Reuse both input checks.","Zero items require zero packs.","Add a pack only for a nonzero remainder. Avoid overflow near Integer.MAX_VALUE."]} :
        {prompt:"Support two inclusive age limits instead of one. Reject inverted ranges.",rubric:["Reject negative ages and limits.","Reject a minimum above the maximum.","Exercise both endpoints and values on either side."]}
    };
  }

  function scanning(family,depth,size,pick) {
    const chars = family === "string", words = family === "collection";
    const [cls,name,type,param,unit] = chars ? ["Letters","text",S,"a string of lowercase English letters","letter"] :
      words ? ["WordList","words",L,"a list of non-null strings","word"] :
      ["Samples","samples",A,"an array of integer readings","reading"];
    const offset = chars ? pick([98,100,106,109,110,114,118,121]) : pick([2,3,4,5,6,7]);
    const raw = k => chars ? String.fromCharCode(offset+k) : words ? "x".repeat(offset+k) : offset+k;
    const limit = chars ? literal(raw(0),C) : literal(offset);
    const upper = pick([true,false]);
    const relation = chars ? (upper ? "at or after" : "at or before") :
      upper ? "at least" : "at most";
    const test = chars ? `${relation} '${raw(0)}' alphabetically` :
      words ? `with String.length() ${relation} ${offset}` : `of ${relation} ${offset}`;
    const result = `the number of ${unit}s ${test}`;
    const seq = variable(name,type), i = variable("i"), count = variable("count");
    const entry = method("countMatches",I,seq);
    const item = access(seq,i);
    const key = words ? access(item) : item;
    const helperArg = variable(chars ? "letter" : words ? "length" : "sample", key.type);
    const condition = threshold(depth > 1 ? helperArg : key, limit, upper, false);
    const qualifies = method("qualifies",B,helperArg);
    qualifies.body = [ret(condition)];
    const at = method("valueAt",key.type,seq,i);
    at.body = [ret(key)];
    const predicate = depth > 1 ? call(qualifies,depth > 2 ? call(at,seq,i) : key) : condition;
    const length = site(access(seq),{skip:binary(access(seq),"-",1)});
    const increment = site(binary(count,"+",1),{reset:literal(1)});
    entry.body = [branch(isNull(seq),invalid),set(count,0,true),set(i,0,true),
      loop(binary(i,"<",length),branch(predicate,set(count,increment)),set(i,binary(i,"+",1))),
      ret(count)];
    const yes = raw(upper ? 1 : -1), no = raw(upper ? -1 : 1), edge = raw(0);
    const input = a => [chars ? a.join("") : a];
    const prefix = Array.from({length:size-1},() => pick([yes,no,edge]));
    const methods = [entry,qualifies,at].slice(0,depth);
    const summary = chars ? "Count letters on one side of an alphabetical cutoff." : words ?
      "Count words by length, including duplicates." : "Count sensor readings that meet an inclusive threshold.";
    return {
      methods,cls,summary,rule:`Return ${result} without changing the input.`,
      params:[param + ", possibly empty"], result,error:`if ${name} is null`,
      constraint:chars ? "Use lowercase English letters a through z." : words ? "Assume every list element is a non-null string. Count duplicates separately." : "",
      plan:["Reject null. Start the counter and index at zero.",
        `Inspect each ${unit} in input order. Increment the counter once for each ${unit} ${test}.`,
        "Advance the index on every iteration. Return the counter after the last item."],
      completion:simple(condition),alternatives:[java(limit)+(upper ? " <= " : " >= ")+java(condition.left)],
      scenarios:[[input([...prefix,edge,no,yes]),"This mixes the cutoff, a miss and a final match."],
        [input([]),"Empty input skips the loop."],[input([no]),"One nonmatch."],
        [input([edge]),"Equality must count."],[input([yes]),"An unambiguous match at the last index."],
        [input([yes,yes]),"Each match contributes separately."],[[null],"Reject a missing input."]],
      faults:{
        boundary:["The comparison drops a value exactly at the cutoff.","Include equality in the comparison.","Trace one item at the exact cutoff."],
        skip:["The loop exits before processing the last index.",`Use i < ${java(access(seq))}.`,"Try a sequence of length one."],
        reset:["Assigning 1 erases earlier matches.","Add one to the current count.","What happens at the second match?"]
      },
      change:{prompt:`Return the zero-based index of the first matching ${unit}, or -1 when none match. Keep the same input rules.`,
        rubric:["Keep null rejection and the inclusive comparison.","Stop on the first match, including index zero.","Check empty input, a final-only match and two matches."]}
    };
  }

  function reduction(depth,size,pick) {
    const d = pick([2,3,4,5]), x = variable("units");
    const entry = method("rounds",I,x);
    const inner = method("countRounds",I,x);
    const next = method("reduce",I,x);
    const recursive = depth === 1 ? entry : inner;
    entry.body = [branch(binary(x,"<",0),invalid)];
    if (depth > 1) entry.body.push(ret(call(inner,x)));
    const expr = site(binary(x,"/",d),{step:binary(x,"/",d+1)});
    next.body = [ret(expr)];
    const tail = call(recursive,depth === 3 ? call(next,x) : expr);
    recursive.body = [...(recursive.body || []),branch(binary(x,"==",0),ret(site(literal(0),{base:literal(1)}))),
      ret(binary(1,"+",tail))];
    return {
      methods:[entry,inner,next].slice(0,depth),cls:"Reduction",
      summary:"Count how many rounds it takes to reduce a quantity to zero.",
      rule:`Until zero, divide units by ${d} using integer division. Return the number of divisions.`,
      result:"the number of rounds, zero for zero units",error:"if units is negative",params:["starting quantity"],
      completion:simple(expr),alternatives:[`(units / ${d})`],
      plan:["Reject negative units. Zero needs no divisions.",`For a positive input, divide by ${d} and solve the smaller problem.`,
        "As each call returns, add one for the division in its own frame."],
      scenarios:[[[d**size],"An exact power separates two possible divisors."],[[0],"Zero requires no steps."],[[1],"One division reaches zero."],
        [[d-1],"Just below the first full divisor."],[[d],"The first division leaves one."],[[-1],"Reject negative input."]],
      faults:{
        step:["The recursive step uses a larger divisor, so some inputs reach zero early.",`Divide units by ${d} before the recursive call.`,"Trace the first input that should take two steps."],
        base:["The base case adds a round even though it performs no division.","Return 0 when units is zero.","Start the trace at zero."]
      },
      change:{prompt:"Implement the same public method iteratively without recursion.",
        rubric:["Keep the exception and the zero case.","Each iteration must reduce the argument with integer division.",`Check the neighbouring inputs ${d-1}, ${d} and ${d+1} against the original.`]}
    };
  }

  function javaValue(type,x) {
    if (x === null) return "null";
    if (type === A) return "new int[]{" + x.join(", ") + "}";
    if (type === L) return "java.util.List.of(" + x.map(s => JSON.stringify(s)).join(", ") + ")";
    return JSON.stringify(x);
  }
  function tests(cases) {
    return ["import static org.junit.jupiter.api.Assertions.*;","import org.junit.jupiter.api.Test;","",
      "public class PracticeTest {",...cases.flatMap(({call,expected,why},k) => [
        "    // " + why,"    @Test void example" + (k+1) + "() {",
        expected === "IllegalArgumentException" ?
          `        assertThrows(IllegalArgumentException.class, () -> ${call});` :
          `        assertEquals(${expected}, ${call});`,
        "    }"
      ]),"}"].join("\n");
  }
  function measure(methods) {
    let decisions = 0, nesting = 0;
    function walk(body,depth) {
      nesting = Math.max(nesting,depth);
      for (const node of body) if (node.body) {
        decisions++;
        walk(node.body,depth+1);
      }
    }
    for (const m of methods) walk(m.body,0);
    return {methods:methods.length,decisions,nesting,cyclomatic:decisions+methods.length};
  }
  function make({family="arithmetic",seed=1,bug,depth=1,size=1} = {}) {
    const info = families.find(f => f.id === family);
    check(info && [1,2,3].includes(depth) && [1,2,3].includes(size),"Invalid generator setting");
    bug = bug || info.bugs[0].id;
    check(bug === "clean" || info.bugs.some(b => b.id === bug),"Unknown mutation for this family");
    let state = seed >>> 0;
    function pick(list) {
      state = (Math.imul(1664525,state) + 1013904223) >>> 0;
      let x = Math.imul(state ^ state >>> 15, 0x85ebca6b);
      x = Math.imul(x ^ x >>> 13, 0xc2b2ae35);
      return list[((x ^ x >>> 16) >>> 0) % list.length];
    }
    const m = family === "recursion" ? reduction(depth,size,pick) :
      ["arithmetic","conditional"].includes(family) ? numbers(family,depth,size,pick) :
      scanning(family,depth,size,pick);
    m.family = family;
    const file = m.cls + ".java";
    const correct = materialize(m.methods,"clean");
    const suspect = materialize(m.methods,bug);
    const reference = {[file]:render(m,correct)};
    const files = {[file]:render(m,suspect)};
    const entry = correct[0];
    const seen = new Set(), cases = [];
    let trace;
    for (const [args, why] of m.scenarios) {
      const call = m.cls + "." + entry.name + "(" +
        args.map((x,i) => javaValue(entry.params[i].type,x)).join(", ") + ")";
      if (seen.has(call)) continue;
      seen.add(call);
      const expected = execute(correct,args).out;
      const run = execute(suspect,args);
      if (!trace && (bug === "clean" || run.out !== expected)) {
        trace = run.trace;
        cases.unshift({call,expected,actual:run.out,why});
      } else cases.push({call,expected,actual:run.out,why});
    }
    check(trace, "Missing counterexample");
    check(reference[file].split(m.completion).length === 2,"Ambiguous completion");
    const [cause,fix,hint] = m.faults[bug] || [
      "The implementation agrees with these examples. Passing a finite suite cannot prove correctness.",
      "Keep the existing behaviour. Look for an untested input partition.",
      "Compare ordinary, boundary and invalid inputs independently before proposing an edit."
    ];
    return {title:info.title,summary:m.summary,
      spec:[m.rule,m.constraint,"Throw IllegalArgumentException " + m.error + "."].filter(Boolean).join(" "),
      plan:m.plan,files,reference,call:cases[0].call,expected:cases[0].expected,actual:cases[0].actual,
      trace,cases,junit:tests(cases),diagnosis:{kind:labels[bug],cause,fix,hint},
      change:m.change,completion:{file,before:m.completion,answer:m.completion,alternatives:m.alternatives,
        why:m.plan.slice(1).join(" ")},metrics:measure(suspect)};
  }
  return {families,make};
});
