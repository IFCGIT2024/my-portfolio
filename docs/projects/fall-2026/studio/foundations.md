# Focused Java generator

## Baseline and criteria

The original array scorer supports reproducible seeds, working examples, plausible mutations and short explanations. Its eight settings reuse the same decision about a numeric array. Reading the same loop in a sports example and a book example is weak evidence of transfer. A single numeric result cannot distinguish a mistaken predicate from a mistaken accumulation rule.

Before expanding the grammar, we required a public contract, an example that separates each fault from the reference, a passing control, a boundary or exception, and consistent execution and explanations. A change to method count must preserve the public result. No exercise should depend on a learner writing an exact answer string to demonstrate general Java skill.

## Two engineering perspectives

**Java engineering.** A fixture with a plausible answer can still contain an invalid access, an accidental second bug or a misleading precondition. Keep inputs inside the declared domain. Use executable public calls and JUnit 5 examples. Use package-independent static methods to isolate arithmetic, control flow and calls. Move to the project cases for object identity, access and collaboration. Making every helper public would let tests bypass validation and tie them to a particular decomposition.

**Procedural generation.** A larger Cartesian product of labels and literals can give a false impression of variety. Unconstrained token substitution can also make code impossible to execute. The selected approach composes expressions and statements from a finite typed grammar. It deliberately repeats the counting structure across three representations for near transfer. Recognizing the same algorithm in a word list is a useful intermediate goal. Require a separate unfamiliar project before drawing conclusions about wider transfer.

## What changes and what stays fixed

| Family | Decision the learner must make | Example transfer or modification |
| --- | --- | --- |
| Packing boxes | Distinguish quotient, remainder and a repeated input | Count a partly filled pack without overflow |
| Entry rules | Check the allowed side and equality | Validate a two-sided inclusive interval |
| Dispatch codes | Select a switch case or default after input validation | Add a zero-code service without changing the other branches |
| Sensor samples | Trace an index and counter over an integer array | Find the smallest index that matches |
| Text scan | Compare characters in lowercase English text | Keep the original positions while scanning backwards |
| Word list | Distinguish list size from each string's length | Preserve the first position in a list containing duplicates |
| Reduction rounds | Separate recursive descent, base case and return | Replace recursion with iteration and compare behaviour |

Generate with `Foundations.make({family:"array",seed:2,depth:1,size:1,bug:"boundary"})`. Seed and family determine the contract. Method count changes decomposition. Sample size changes the sample's length or magnitude where meaningful. A targeted fault only changes one expression. A clean case changes none. Equality probes and switch cases can keep the same primary input across size settings. Method count measures the number of declarations, not maximum call depth. A recursive method can create many frames.

For that example, the cutoff is 8. With a reading of exactly 8, the contract counts one item. The strict comparison returns zero. A second probe with two clearly qualifying values distinguishes a lost increment from an incorrect cutoff. For an independent attempt, ask for the smallest failing input and the missing boundary *before* exposing the example or trace.

## Implementation boundaries

1. Builders create typed variables, literals, comparisons, arithmetic, indexed access, invocations, conditions, loops, switch arms and returns. Checked constructors reject incompatible types, arities and mutation result types. Public preconditions restrict arithmetic to products that fit in an int, text to lowercase English letters, and lists to non-null strings.
2. The reference and suspect are separate traversals of the same syntax tree. The suspect traversal applies one tagged replacement and asserts the edit count. The renderer emits Java and Javadoc. The small interpreter traverses generated nodes only. Its trace records the active frame, stack, decisions, assignments and returns, with a finite step limit. Learner submissions never enter the interpreter.
3. The scenario builder compares both models, requires a distinguishing call for a fault and emits public JUnit assertions against the reference. The first observed mismatch is a witness, with no guarantee of minimality. Clean cases vary the main call to prevent learners guessing a fixed answer such as true on every age comparison. The underlying set of inputs is the same for a reference and its mutations. Completion blanks must match one source location. Each includes two alternative expressions for comparison. The set of examples is incomplete. Evaluate further valid solutions against the contract and tests.
4. Structural metrics count methods, branching decisions, maximum block nesting and summed method cyclomatic complexity. Each non-default switch arm adds one decision. These are descriptive counts. They provide no calibrated estimate of mental effort.

## Iteration and checks

The first pass supported six families and forward traversal. Across seeds 0 to 99 with one method, the default fault and the smallest sample, only 4 to 16 different main calls appeared per family. We considered multiplying the scenario names. We instead varied actual operands, added reverse traversal and switch dispatch, and used words of known lengths. The first switch pass exposed a completion bug where a short arithmetic expression also occurred inside a longer expression. Reordering one independent addition and enforcing unique replacement sites removed the ambiguity.

| Default family | Distinct Java sources in first 100 seeds | Distinct main calls |
| --- | ---: | ---: |
| Packing boxes | 23 | 87 |
| Entry rules | 2 | 58 |
| Dispatch codes | 91 | 6 |
| Sensor samples | 83 | 97 |
| Text scan | 61 | 81 |
| Word list | 31 | 33 |
| Reduction rounds | 11 | 11 |

This is a bounded sample. A changed literal counts as a new source. The counts say nothing about learning effectiveness. In particular, repeating the entry-rule exercise can train a two-pattern shortcut. Change the task or representation once the learner can explain why each endpoint behaves as required.

Run `node tests/studio-foundations.cjs` from the repository root with Node and JDK 21. Its JavaScript checks passed for 3,375 generated configurations, 21,555 case outcomes and 2,430 defect witnesses. An independent reader uses only the public specification and Java call. It computes complete packs by subtraction and counts successive powers for reduction rounds. It also checks deterministic replay, single-site mutation, exception coverage, completion uniqueness, and preservation of observable behaviour across method extraction. A separate check of 100 consecutive seeds per family found no specification changes across the nine depth/size combinations.

The JVM phase builds isolated nested classes in a temporary test harness, probes control-flow decisions including switch selection, calls original and alternative expressions, and compares the results with the model. It runs trusted generated exercises only. Refer to the verification report for execution status. Set `JUNIT_JAR` to a standalone JUnit Platform console jar to run the generated JUnit 5 classes too. This optional phase checks each expected failing test by name, as well as the passing counts for every clean and mutated family. Use `--model-only` for the JavaScript checks alone. The checks cannot exhaust all legal Java inputs, verify every local variable snapshot or prove equivalence of arbitrary solutions. A human review is still necessary when prose and implementation could share a misconception.
