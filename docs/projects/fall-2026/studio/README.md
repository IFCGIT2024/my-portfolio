# Java Learning Studio

[Open the studio](https://ifcgit2024.github.io/my-portfolio/docs/projects/fall-2026/java-studio.html) · [Competency coverage matrix](learning.md#competency-coverage-matrix) · [Verification and accessibility](verification.md) · [Decision record](decisions.md)

The exit task is to change an unfamiliar Java system. The learner must explain a public contract, predict an execution, distinguish broken code from a broken expectation, write a regression test and justify a change across files. A reviewer needs the resulting files, reasoning and test results.

## A first session

1. **Read one method.** Start with the packing example. Find the two inputs, choose an example by hand and compare it with the three-step plan. Try the plan in reverse by rewriting the requirement from the code.
2. **Make a prediction.** Choose *Predict on a fresh example*. Write one reason before checking. Use *Trace* to find the first step that differs from your prediction. A trace is a model of the supplied source.
3. **Isolate one error.** [Study equality in a short array](https://ifcgit2024.github.io/my-portfolio/docs/projects/fall-2026/java-studio.html?family=array&seed=2&task=debug&fault=boundary). Use *New example* to keep the same fault. When it becomes predictable, choose *Configure → Blind mix*. A case can be correct.
4. **Test your tests.** [Build a fault-detecting suite](https://ifcgit2024.github.io/my-portfolio/docs/projects/fall-2026/java-studio.html?family=conditional&seed=67&task=probe). Enter the predicted value only for calls you would test. After the first success remove one call. What survives now? Write the public assertions in *Write JUnit tests*.
5. **Test the public contract.** [Try the helper experiment](https://ifcgit2024.github.io/my-portfolio/docs/projects/fall-2026/java-studio.html?family=ledger&task=refactor). Open *Why hide a helper?* Predict which client compiles as visibility and names change. Then decide what to keep private in the wallet. Compare this with a listener callback or an override in the scoreboard.
6. **Transfer the skill.** [Take the project challenge](https://ifcgit2024.github.io/my-portfolio/docs/projects/fall-2026/java-studio.html?family=dispatch&depth=3&size=2&task=integrate&seed=41&support=solo&fault=mix). Work from the brief, inspect the files, sketch dependencies and use *Edit* to write tests and change code. Give another person the ZIP and your report. Revisit a different family after a delay. A fresh context is only a proxy for transfer.

The [original 23 drills](https://ifcgit2024.github.io/my-portfolio/docs/projects/fall-2026/java-drills.html) retain their seeded links, the one-to-six working variable control, loop choices, several Javadoc formats and fixed-length branch-path exercises. Use them to isolate syntax or branch coverage. The [JUnit workshop](https://ifcgit2024.github.io/my-portfolio/docs/projects/junit-lab/index.html) offers more scaffolding.

## What the learner sees

**Methods** isolates one operation and its decomposition. **Projects** introduces collaborating files, mutable state, ownership, inheritance, dispatch and file boundaries. The same workspace holds the API, highlighted supplied source, stepper, cases, draft editor and, for projects, a small UML relationship builder. The wallet trace includes a reference diagram at the binding step. Reveal a model solution only after an attempt or deliberate request.

*Configure* pins seed, size, decomposition or collaboration depth, source variant, guidance and practice pattern. Hold all other controls fixed when exploring one variable. In automatic mode the first diagnosis switches to a blind snapshot. It keeps the same task context and carries over saved tests and notes. The repair and subsequent change use that snapshot. For identical source across every activity pin a variant or choose the blind mix at the outset. *New example* renews the seed. *Copy link* omits all private work. Reopening an identical link can restore that browser's draft.

Independent creation gets its own blank body. For an ordinary project change, use *Edit* on the full file set. The original source remains available for comparison. Use *Add class* for a new collaborator. End a test class name in Test or Tests. The download includes editable Maven sources, tests, the specification, exercise link, saved reasoning and UML relationships. Replace the intentional failure in MyTests.java with assertions. Review all code first. With JDK 21 and Maven installed, extract the ZIP, open its pom.xml as a project and run `mvn test` in that directory. Maven may need a network connection for dependencies. Record the failing baseline before editing and run the whole suite again after each repair and refactor.

The page does **not** execute user code. The test challenge compares chosen expected outcomes with generated program models. Arbitrary Java and JUnit submissions, explanations, UML and refactorings require a local run or reviewer. Reports and progress are local to this browser profile.

## Architecture

| Boundary | Responsibility and constraints |
| --- | --- |
| [Focused generator](foundations.md) | Seven typed expression and statement families. Deterministic input, method composition, bounded evaluation, controlled mutation and Java rendering. |
| [Project generator](projects.md) | Three stateful systems with seeded templates, scenario simulators, explicit public requirements and separate issue switches. These templates share the exercise interface with the method generator. |
| [Activity rules](activities.js) | Nineteen activities tagged to outcomes. Selected inputs, trace queries, bounded completion variants, diagnostic prompts and a mutation matrix. Each candidate test must first agree with the public oracle. A fault is detectable only when a matching call changes the observable result. |
| [Learning model](learning.md) | Advisory prerequisites, criteria, event validation, migration, scheduling and separate evidence summaries. A checked subskill cannot certify an open deliverable. |
| [Controller](studio.js) | URL configuration v1, focus and navigation, snapshot selection, editors, guided steps, progress, and versioned local draft maps. It renders student text as text and passes only generated code to the model. |
| [Export](archive.js) | Client-side ZIP creation for restricted Java filenames, test and production directories, notes and a Maven descriptor. No server or execution endpoint. |
| [Worked access example](access.js) | Fixed comparison between a helper client and a caller of the public API. Compiled separately in the test harness. |

**Adding a family.** Define metadata and stable fault IDs. The generator takes family, unsigned seed, depth, size and bug. Its public result contains summary, spec, plan, files, reference, call, expected, actual, cases, trace, junit, completion, diagnosis, change and metrics. Projects add relations and design. Supply one complete API, a unique completion site and a nonempty trace. Include a legal control, a failure boundary and an invalid input. A functional mutant needs a witness. Exercise the common suite matrix as well as an independently written oracle. Check declaration types, alternative solutions, exception class, state snapshots, ambiguous boundaries and actual Java before adding the family to the picker.

**Data and replay.** Source snapshots are generated again from a shared URL. Draft keys use family, seed, fault, depth and size. The UI keeps independent work apart from repairs, validates stored values and offers file reset and a separate explicit history reset. A browser quota error can make work session-only. Use the download before clearing local data or changing computers. Other people sharing a browser profile may see that data. Changing generator semantics requires a schema or replay migration.

## Standards and instructional basis

The [learning guide](learning.md) gives the instructional rationale, limitations and a review protocol. Technical references include the [Java language rules on shadowing](https://docs.oracle.com/javase/specs/jls/se21/html/jls-6.html#jls-6.4.1), [inheritance and overriding](https://docs.oracle.com/javase/specs/jls/se21/html/jls-8.html#jls-8.4.8), [JUnit 5 guide](https://docs.junit.org/5.13.4/user-guide/), [Maven layout](https://maven.apache.org/guides/introduction/introduction-to-the-standard-directory-layout.html) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
