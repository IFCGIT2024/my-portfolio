(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.JavaQuestions = factory();
})(globalThis, function () {
  "use strict";

  function build(p) {
    const questions = [];
    // The renderer shuffles choices together with their original indices.
    function group(group) {
      return (id, title, view, prompt, choices, hint, explanation, snippet) => {
        questions.push({ id, group, title, view, prompt, choices, answer: 0, hint, explanation, snippet });
      };
    }
    const contract = group("Contracts"), testing = group("Testing"), design = group("Design");
    const { name, param, paramDescription: items, limit, tests, helper, total } = p;
    const [missing, empty, equal, below, above] = tests;
    const wrongParam = `@param ${param} the ${items}, must contain at least one element`;
    const wrongThrows = `@throws NullPointerException if ${param} is null`;
    const otherException = text => text.replace("IllegalArgumentException", "NullPointerException");
    const delta = equal.result - empty.result;
    const calculation = `${empty.result} ${delta < 0 ? "−" : "+"} ${Math.abs(delta)} = ${equal.result}`;
    const boundaryNote = `At the cutoff, ${limit} ${p.op} ${limit} is ${p.op.includes("=")}. For that one element, the total is ${calculation}.`;

    contract("javadoc", "Match the Javadoc", "code",
      `Which comment accurately documents ${name}?`,
      [p.doc, p.doc.replace(p.returnDoc, p.altReturnDoc),
        p.doc.replace(p.paramDoc, wrongParam), p.doc.replace(p.throwsDoc, wrongThrows)],
      "Check the comparison at equality, the empty array and the null guard separately.",
      `${boundaryNote} An empty array gives ${empty.result}. A null reference triggers ${missing.result}.`);

    contract("param", "Choose the parameter", "code",
      "Which @param tag names the declared parameter and describes all valid inputs?",
      [p.paramDoc, wrongParam, `@param ${total} the ${items} supplied by the caller`,
        `@param ${param} one integer representing the array length`],
      "Look between the parentheses of the public method declaration.",
      `The caller supplies int[] ${param}. The array can be empty. The method creates ${total} locally.`);

    contract("returns", "Choose the result", "code",
      `Which @return tag describes what ${name} computes?`,
      [p.returnDoc, p.altReturnDoc, `@return the index of the first matching element, or -1 if none match`,
        `@return the length of ${param}, including all elements`],
      `Follow the updates to ${total}, especially when an element equals ${limit}.`,
      `${boundaryNote} The method returns the accumulated value of ${total}.`);

    contract("throws", "Document the exception", "code",
      "Which @throws tag matches the explicit check at the method boundary?",
      [p.throwsDoc, wrongThrows, `@throws IllegalArgumentException if ${param} is empty`,
        `@throws IllegalArgumentException if ${param} contains ${limit}`],
      "An empty array is an object with length zero. A null reference points to no array.",
      `${missing.call} throws ${missing.result}. Both ${empty.call} and ${equal.call} return normally.`);

    contract("problem", "Match the problem", "code",
      "Which problem statement matches the public method for every input?",
      [p.brief, p.altBrief, otherException(p.brief), otherException(p.altBrief)],
      "Try one element exactly at the cutoff, then a null reference.",
      `${boundaryNote} The explicit guard throws ${missing.result} for null.`);

    contract("signature", "Select the declaration", "hidden",
      `Which public static declaration for ${name} matches this Javadoc? The caller supplies an int array and expects an int.`,
      [p.signature, `public static int ${name}(int ${param})`, `public static int[] ${name}(int[] ${param})`,
        `public static int ${name}(int[] ${param}, int cutoff)`],
      "Read the return type before the method name. Count the documented parameters.",
      `One @param documents an array of ${items}. The result is a single int. The cutoff is internal.`, p.doc);

    const assertEquals = n => `assertEquals(${n}, ${equal.call});`;
    const assertThrows = (type, call) => `assertThrows(${type}.class, () -> ${call});`;
    const testScope = "Assume JUnit 5 assertions and the public method are statically imported.";
    testing("boundary", "Test the cutoff", "contract",
      `Which assertion checks the exact expected result for a single value of ${limit}? ${testScope}`,
      [assertEquals(equal.result), assertEquals(equal.result + 1), assertEquals(equal.result - 1),
        assertThrows(missing.result, equal.call)],
      "Work out the contribution of that one element from the written rule.",
      `${boundaryNote} In assertEquals, the expected value comes first and the method call comes second.`);

    testing("null-test", "Test the exception", "contract",
      `Which assertion verifies the documented failure for a null argument? ${testScope}`,
      [assertThrows(missing.result, missing.call), assertThrows("NullPointerException", missing.call),
        assertThrows(missing.result, empty.call), `assertEquals(${empty.result}, ${missing.call});`],
      "Give assertThrows the expected exception class and a lambda that makes the call.",
      `The lambda lets JUnit observe the exception from ${missing.call}. Passing an empty array instead would return ${empty.result}.`);

    testing("partitions", "Select boundary tests", "contract",
      `Which set tests the value ${limit} and its two nearest integer neighbours in isolation?`,
      [[below, equal, above], [below, empty, above], [missing, equal, above], [below, equal, empty]]
        .map(cases => cases.map(t => t.call).join("\n")),
      "Use three one-element arrays. A missing array and an empty array exercise separate cases.",
      `Test ${limit - 1}, ${limit} and ${limit + 1} separately. The expected results are ${below.result}, ${equal.result} and ${above.result}, respectively.`);

    const extracted = p.methods === 2;
    design("visibility", "Choose access modifiers", "hidden",
      `Practice is a public class. Unrelated callers in other packages need ${name}. ` +
        (extracted ? `Only Practice needs ${helper}. ` : `You plan to extract ${helper} for use only inside Practice. `) +
        "Which access levels expose the smallest API that meets these requirements?",
      [["public", "private"], ["public", "public"], ["protected", "private"], ["public", "package-private"]]
        .map(([api, internal]) => `${name} — ${api}\n${helper} — ${internal}`),
      "Consider what an unrelated class in another package must be able to call.",
      `Expose ${name} publicly. Keep ${helper} private so its signature can change without affecting callers. Test the rule through ${name}.`);

    design("refactor", "Choose a refactoring", "code",
      "Which change preserves the public API, results and exceptions for every input?",
      [extracted ? `Rename the private helper ${helper} and update every call to it.`
        : "Extract the condition into a private static boolean helper with the same inputs and rule.",
        `Replace ${p.op} with ${p.op.includes("=") ? p.op[0] : p.op + "="} at the cutoff.`,
        `Return ${empty.result} when ${param} is null.`,
        `Make callers pass ${limit} as a required extra argument to ${name}.`],
      "Think about existing calls and tests for equality and invalid input.",
      `The ${extracted ? "rename" : "extraction"} is internal. The other changes affect the cutoff rule, null handling or the public declaration. Run the same tests before and after.`);

    design("guard", "Choose a guard", "contract",
      `Which first statement enforces the contract before any access to ${param}? The calculation follows this statement.`,
      [`if (${param} == null) throw new IllegalArgumentException();`,
        `if (${param}.length == 0 || ${param} == null) throw new IllegalArgumentException();`,
        `if (${param} == null || ${param}.length == 0) throw new IllegalArgumentException();`,
        `if (${param} == null) return ${empty.result};`],
      "Evaluate the left side of each || first, once with null and once with an empty array.",
      `Reading ${param}.length on null throws NullPointerException. Reject null explicitly with IllegalArgumentException and allow an empty array to return ${empty.result}.`);

    return questions;
  }

  return { build };
});
