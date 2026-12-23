# Learning design and assessment guide

A learner should be able to take an unfamiliar change request, explain the affected behavior, test a public interface, locate a failure and deliver a small justified change. Use the final row of the matrix as a performance task. Work backward to a missing skill when a learner gets stuck. Keep their explanation alongside the edited source, tests and actual results.

## Start with a complete example

Use Entry rules to model the method as a whole. For a rule that allows entry at age 16 or older, ask what happens at 15, 16 and 17. Sketch the algorithm in words, express the boundary in Javadoc, then check one line of Java. Change `>=` to `>`. At 16 the rule and the implementation now disagree. If the learner blames the return statement, ask them to predict the value of the condition first.

Practice that single equality error with a few new limits. Fade the worked solution and remove the named hint. Ask for a prediction, a reason and a counterexample before inspecting a trace. Next mix in a clean implementation, a faulty expectation or an unclear requirement. A learner should be willing to say that the available evidence does not justify editing the source.

Revisit the idea in Sensor samples and then in Sensor log. In a file, an early blank line may prevent the boundary value from ever reaching the comparison. A good diagnosis separates “the value was skipped” from “the value was rejected.” Request one input that distinguishes the explanations. Finally, have the learner make and defend a change in a different project without a model solution.

The sequence borrows the Predict, Run, Investigate, Modify, Make structure of PRIMM. Inspecting the generator’s model can support investigation. To establish what a learner’s edited Java actually does, compile and run it separately in a suitable Java environment. A modeled result cannot verify an edit.

## Competency coverage matrix

Prerequisites identify useful remediation routes. They never lock out experienced learners. “Evidence” means what a reviewer needs to see for **the whole outcome**. Automatically checked subproblems cover only part of these criteria. The short rubric displayed in the studio is defined by `Learning.skills`.

| Skill and prerequisites | Instruction and deliberate practice | Evidence to collect | Transfer probe |
| --- | --- | --- | --- |
| Read a brief · none | Orient, then plan. Paraphrase Packing boxes and draw a tiny input-to-output example. | Explain the result with ordered steps. Identify a missing rule and request a decision before coding. | Ask which of two observable results is intended in an ambiguous project. |
| Trace execution · read | Predict, then investigate. Track the divisor and return values in Reduction rounds. | Record a prediction, decisive condition and final state. Explain the first divergence between predicted and observed state. | Follow a Live scoreboard callback across objects. |
| Write a contract · read | Write parameters, results and exceptions for Entry rules before inspecting the implementation. | Another person can derive the expected boundary behavior, invalid-input response and any side effects. | Reconcile documentation with the signed-off behavior of a new project. |
| Design tests · contracts, trace | Derive a JUnit test from the brief, then inspect decisions. Try below, at and above the Sensor samples threshold. For Dispatch codes test a switch case, the default and a negative value. | Show expected results and justify uncovered branches. Run the tests against clean and faulty versions. | Find a legal input that exposes a Sensor log fault without depending on a private method. |
| Diagnose a fault · test | Compare the symptom with competing hypotheses. Isolate the first divergent step. | Give a small witness, a falsifiable cause and a regression check. Challenge an incorrect test when appropriate. | Distinguish a wrong dispatch target from an early event notification. |
| Protect invariants · contracts, test | Contrast illegal argument values and expressions Java rejects at compile time. Trace the order of validation and state updates. | Test both sides of a guard and check unchanged state after rejection. Explain who owns the rule. | Apply a similar rule at an object constructor or file boundary. |
| Implement a method · trace, contracts, test | Complete an expression, modify a rule, then reimplement a method from a blank body. | Present a terminating Java solution and actual checks on nominal, boundary and previously unseen inputs. | Reimplement an array traversal for strings or a collection. |
| Model responsibilities · contracts, guard | Draw class and object relationships in Shared wallet or Live scoreboard. Mark which objects share state. | Defend access modifiers, ownership, dynamic dispatch and a concrete SOLID trade-off. | Add a second observer without changing the scoring policy. |
| Refactor safely · debug, build, design | Characterize public behavior, identify a concern and isolate one structural edit. | Run the same tests on both versions. Explain any interface change, effects on coupling and what the suite cannot rule out. | Remove a dependency on a concrete collaborator in an unfamiliar project. |
| Change a project · refactor, guard | Map a public event through collaborators. Add a failing test for a new requirement. Implement and retest. | Present a requirement, call path, patch, regression results and unresolved risks. Distinguish feature changes from bug fixes and refactoring. | Independently make a different change in a second project after a delay. |

## A capstone a peer can assess

Start with a fresh Live scoreboard project and the public scoring rule. Ask the learner to make a second display receive every update. First agree on the expected event order and what a zero hit should do. Before viewing reference code, require a class sketch, an example event sequence and a public test that captures the updates. Require a failing example for any suspected existing fault.

Compare a hit below the cutoff with a bonus hit followed by zero. If the score is right but the displayed value lags, inspect the order of mutation and notification. If the score is already wrong, inspect method signatures and runtime dispatch. Keep each repair separate from the requested enhancement. Run earlier cases again after adding the display.

Review each rubric item as **observed**, **needs revision** or **not yet observed**. Link each observation to a file, test result or explanation. Accept a different design that preserves the agreed contract. An implementation that merely compiles leaves the behavior unverified. A correct output with an unexplained duplicate callback needs a targeted follow-up. To check transfer, move to another project and withhold the above suggestions.

## How to interpret the evidence log

- An exposure records a view. A recognition response records a checked selection. A draft submitted without a verifier remains unverified. These are useful practice records.
- A checked first response can enter the independent series when it requires recall, application or verified production and there is no reported guess, assistance or prior logged encounter with the same family and seed or an identical case fingerprint. A fingerprint compares generated material across seeds. It cannot establish conceptual equivalence. A changed identifier or constant can yield a new fingerprint. Switching variants or skills cannot make the same case fresh again.
- Attempts include misses. Independent, near, far and delayed **successes** each have their own attempt denominator. Recognition, reported help, repeated cases and confidence are overlapping descriptive tags. Never add these counts into a score.
- Near transfer requires a designated near prompt, a new seed and a prior independent success for that skill in the same family. Far transfer requires a designated far prompt, an earlier unaided success in the skill and the first logged encounter with the target program family across the studio. A failed first transfer attempt stays in the denominator. Revisiting that family does not re-create novelty. Family changes are a proxy. Two families can share almost all of the same reasoning. Validate meaningful distance by inspecting the transfer probe and artifact.
- Delayed retrieval requires an earlier independent success and at least 24 hours since the last logged activity on the skill. This can overlap with transfer. The boundary tests exercise both one millisecond short of a day and the full interval. Changing a menu label alone cannot produce a delayed result.
- Review defaults to one day after activity. Successful delayed checks extend spacing to 3, 7 and 14 days. A checked miss resets the interval. The next suggestion prioritizes due work, then recent errors and the prerequisite sequence. After visiting every family, further far transfer cannot be established from this log without genuinely new material. A viewed skill can lead to the next topic without satisfying its rubric.
- Use “sure and missed” to ask what evidence would change the prediction. Low confidence on a correct answer is a reason to ask for an explanation. Confidence on checked prompts is self-reported. Unreported guesses, offline help and clock changes are beyond the instrument.

A fresh answer only supports a claim about that specific probe. Easy and difficult variants are not equated. An independent trace prediction cannot establish independent implementation. The studio makes no estimate of mastery, retention probability, course grade or causal learning gain.

### Storage contract

The learning log uses the browser key `csci2134.studio.learning`. Version 2 stores an ordered array under `events`, including time in milliseconds, skill, task, case identity, optional material fingerprint, evidence kind, outcome, assistance, confidence and transfer tag. Older rows lacking fingerprints are still checked by family and seed. The log stores no source text. It is local to this browser profile and origin. Other editing or draft features can have separate storage.

Version 1 is a compatibility format for a list of viewed cases. It migrates to exposure only. The older drills kept a transient reviewed set with no trustworthy evidence to import. Unsupported schemas, malformed rows and future timestamps fail closed. Writes check for a conflicting saved prefix. A save error can mean quota exhaustion, storage restrictions, a changed clock or another tab. Preserve work and check other tabs before any explicit reset. Browser storage is editable, is not a secure gradebook and can be cleared. The prefix check is not a cross-tab transaction.

## Independent design critiques and decisions

| Perspective | Baseline risk or assumption | Alternative considered and decision |
| --- | --- | --- |
| Computer science education | Naming the defect from a short list may teach learners to assume there is always a defect. | Retain named practice for early discrimination. Follow with clean and misleading cases, a falsifiable hypothesis and an actual repair. |
| Instructional design | Jumping directly into a multi-file editor can hide the relation between a requirement and a single decision. | Keep a whole example and a small reversible sequence. Return to the larger project for independent work. Fading depends on the learner’s actions. |
| Cognitive psychology | Changing syntax, domain, state and support together makes a wrong answer hard to interpret. Repeating one case creates familiarity. | Hold some features stable during blocked practice. Then mix cases and delay fresh probes. Give the learner control of help and record its use. |
| Assessment validity | The earlier reviewed counter advanced on reveal. A correctness percentage could also conflate guessing, help and production. | Separate evidence channels, count failures in their own denominators and use human review for open responses. Require a new case for independent evidence, even at the cost of undercounting unaided work on a familiar case. |

### Evidence and validation limits

[Sentance, Waite and Kallia (2019)](https://doi.org/10.1080/08993408.2019.1608781) studied teacher-led PRIMM in secondary schools. This individual Java adaptation lacks the classroom dialogue in that study. [Roediger and Karpicke (2006)](https://pubmed.ncbi.nlm.nih.gov/16507066/) examined delayed recall of prose. [Cepeda and colleagues (2008)](https://pubmed.ncbi.nlm.nih.gov/19076480/) found that productive spacing varied with the desired retention interval in a fact-learning study. These findings motivate fresh retrieval opportunities. They do not validate the local intervals or establish that this product improves programming outcomes.

To evaluate the design with students, first inspect independent submissions on matched unseen cases. Have two reviewers score the same artifacts against the rubric, discuss discrepancies and revise ambiguous prompts. Compare accessible and standard pathways, record when hints were used and repeat with a structurally different delayed task. Treat apparent differences in raw counts as leads for investigation. No learner trial, calibrated difficulty scale, inter-rater reliability estimate or formal course equivalency is claimed.
