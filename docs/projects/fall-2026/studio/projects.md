# Multi-file project workshop

## Design review

A basic array method lets a beginner isolate one comparison. It cannot show why a guard belongs in a constructor, why an apparently correct subclass never runs, or how a parser can lose data even if its predicate works. A larger random class graph would add more things to read without necessarily giving each relationship a purpose. The workshop instead uses three small systems with specific, falsifiable design questions.

| Perspective | Baseline risk or assumption | Choice and remaining challenge |
| --- | --- | --- |
| Student | Knowing a bug name can make the answer visible before reading. | Rehearse one named error, then hide its identity in mixed practice. Ask the learner to predict two competing outcomes and explain an observation that separates them. |
| Computing education | More cases with renamed variables might feel like transfer. | Move from one counter to references, then runtime dispatch or text input. A new seed in the same family counts as practice. Different contexts alone cannot establish far transfer. |
| Software design | Making every routine public makes tests compile. It also commits callers to implementation details. | Test through a public behaviour or an injected listener. Keep internal operations private. Explain the cost of a new type and when to inline a forwarding class. |
| Assessment | Passing tests can conceal the wrong requirement, a stale comment or a broken assertion. | Include clean, misleading Javadoc, bad-test and ambiguous cases. Observe production output separately from the claim in the submitted test. Never infer a missing policy from sample code. |
| Engineering | An evaluator that mirrors a renderer can repeat its errors. | Use an independent calculation, a second calculation from visible requirements, mutation probes and a Java harness. These checks are finite and cannot prove correctness for all inputs. |

## A worked progression

| Project | First observation | Probe that discriminates hypotheses | Independent change and evidence |
| --- | --- | --- | --- |
| Shared wallet | Does a deposit through a second variable affect the original object? | Compare a positive opening without deposits with a deposit from zero. A lost opening implicates assignment to the parameter. A missing deposit implicates object identity. | Add withdrawal. Show successful withdrawal through an alias, rejection of overdrafts, unchanged balance after failure and passing deposit regressions. |
| Live scoreboard | Which implementation receives a primitive argument, and when does the display see it? | Compare a small positive hit with a qualifying hit followed by zero. The zero lets a delayed display catch up without earning another bonus. | Add a recording listener and verify all notifications, including the absence of an update on invalid input. Explain why an interface callback stays public and an internal publication helper can be private. |
| Sensor log | What distinguishes an empty record from end of file? | Use a lone exact threshold, then a leading blank followed by a high value. Try malformed text after a blank to check error handling. | Add a physical line number to malformed-record errors. Preserve the cause, resource cleanup and all valid counts. |

A useful second pass starts with a counterexample and a failing regression test. Write down why one repair might leave a second bug in place. Apply only that repair, repeat the probes and then test the completed change. For a refactoring, capture public behaviour before edits, move or remove an internal helper and rerun the same tests. Compare the public signatures and explain the effect on coupling. Evidence comes from the edited files, observations and reasoning. A revealed reference is a worked example.

## Generation and verification

The project generators in [projects.js](projects.js) use constrained Java templates. They are separate from the smaller expression grammar. Each family selects numeric rules and inputs from a deterministic seed. The depth parameter selects a collaboration or helper structure. Size changes the number of deposits, scoring events or additional high readings. Neither number estimates learner difficulty. A signed 32-bit limit check in the file cases and a large deposit in the wallet cases pressure arithmetic and validation boundaries.

The clean and working trees render from a shared specification with separate fault switches. Trace frames are selected snapshots from a state simulation of the supplied example. They omit library internals, temporary locals and many Java statements. They are not a debugger for edits. In a bad-test case the production result remains correct and the first supplied assertion is deliberately wrong. In an ambiguous case the visible examples avoid the unresolved edge. The displayed implementation illustrates a possible policy, subject to clarification. In a two-fault case focused probes can distinguish each mutation.

Run `node tests/studio-projects.cjs` from the repository root with Node and a JDK 17 or newer. The model checks cover replay, requirements, introductory traces, mutation witnesses, comments and test expectations. The JVM harness compiles generated production classes in isolated package names and invokes both versions for each listed case on representative seeds and depths. It compares the actual exception class or result and inspects notification sequences with an injected listener. Compilation and execution each have a 90-second timeout. Only built-in generated sources are accepted. This harness is unsuitable for untrusted submissions. JUnit examples are separate source files for a local JUnit Jupiter project. For real Jupiter verification, point the environment variable `JUNIT_JAR` at the JUnit Platform console standalone 1.13.4 jar. Run the same command. That mode also compiles generated tests, launches Jupiter and compares failing test identities with the deliberately injected faults. Without that variable the script reports the JUnit stage as skipped. The `--model-only` option skips Java entirely.

## Review iterations and limits

1. A single failing scenario could not distinguish a masked error from its cause. Added a control and probes isolating each single fault. The property test requires a witness in each direction.
2. Returning only the final display could hide reordered or dropped intermediate events. The harness now probes callbacks separately from the final result. The trace model also checks the listener count.
3. Marking incomplete requirements as wrong would teach guessing. Ambiguous variants withhold cases that depend on the missing choice. The expected response is a clarifying question and a test conditional on the answer. The properties screen every example for accidental disambiguation.
4. The earliest file-processing exercise had one class at lower depths. ReadingParser now owns conversion and exception translation while SensorLog owns the resource. Every project requires collaboration, and the lowest depth keeps the threshold inline.

These are small bounded systems. Their class structures recur. They do not simulate an entire application repository or arbitrary input files. Transferring to an unfamiliar codebase, producing a justified patch, compiling learner work and reviewing alternative designs require additional evidence. No learning gain, difficulty calibration or accessibility certification follows from passing software tests.
