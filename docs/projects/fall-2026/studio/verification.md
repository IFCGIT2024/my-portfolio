# Verification and accessibility audit

## Reproducible checks

The scoped [verification branch](https://github.com/IFCGIT2024/my-portfolio/tree/studio-verification) runs the checks with read-only repository permission. The production branch contains the tests, without a background workflow. From the repository root, use Node, JDK 21, unzip and Chrome. Set JUNIT_JAR to the absolute path of a JUnit Platform console standalone jar with Jupiter. The browser suite uses playwright-core 1.51.1 and axe-core 4.10.3.

```sh
node --test docs/projects/fall-2026/tests/java-drills.test.cjs
node docs/projects/fall-2026/tests/2134-java-check.cjs
node tests/studio-learning.cjs
node tests/studio-activities.cjs
node tests/studio-foundations.cjs
node tests/studio-projects.cjs
node tests/studio-export.cjs
CHROME=$(which google-chrome) node tests/studio-browser.cjs
```

Use the standalone launcher jar to enable both JUnit phases. The browser test serves static files on loopback and opens a disposable browser profile. No private browser data or learner edits are used. The Java harness writes only generated, controlled fixtures to temporary directories. The runner is unsuitable for arbitrary submissions.

### Evidence and limits

| Check | Observed result | Interpretation |
| --- | --- | --- |
| [Legacy baseline](https://github.com/IFCGIT2024/my-portfolio/actions/runs/51377455825) | 5 regression tests and 5,570 Java outcomes on 288 generated pairs | Original seeded drilling and counterexamples are preserved. |
| [First integrated models](https://github.com/IFCGIT2024/my-portfolio/actions/runs/51378592330) | 1,212 method checks, 132 branch sequences, 1,068 project comparisons | Representative executable behaviour agreed with the models. |
| [Expanded learning and testing workflows](https://github.com/IFCGIT2024/my-portfolio/actions/runs/51381106706) | 326 history assertions and 17,304 activity instances across 966 configurations and 10 competencies | Checks include schema migration, corruption, confidence, replay, assistance, spacing, novelty, alternative answers and test suites. Every sampled configuration accepted a second suite. |
| [Reference and export checks](https://github.com/IFCGIT2024/my-portfolio/actions/runs/51381808888) | 3,375 method configurations, 21,555 independently derived outcomes and 2,430 fault witnesses. Project properties cover 28,350 variants and 230,850 examples. | Model checks and executable checks have different denominators. The generated inputs are bounded. |
| JVM and trace comparison | 384 method versions, 1,640 calls, 150 path comparisons. 126 project versions and 1,068 comparisons. | Includes alternative Java expressions, mutable state, event ordering and file behaviour. Some individual variable snapshots have only model-level checks. |
| JUnit 5 | 162 method outcomes including 45 intentional failures. 918 project passes and 108 intentional failures. | All 1,188 outcomes matched the predictions, including the identities of the 153 deliberately failing tests. This checks example suites, not student programs. |
| Access and export | Four successful client executions and two expected compile failures. Archive integrity, Unicode round-trip and extracted sample compilation passed. | Restricting visibility and renaming the helper broke the intended clients. The packaged sample used the JDK and launcher jar directly. A full Maven dependency resolution test was not performed. |

## Accessibility audit

Checked against applicable [WCAG 2.2](https://www.w3.org/TR/WCAG22/) A and AA criteria. Automated checks are partial. This is not a conformance certification.

| Area | Inspection or test | Remaining work |
| --- | --- | --- |
| Structure, names and contrast | Chromium with axe-core on the worked view, settings, trace, progress, guard, mutation suite, diagnosis, editor, access experiment, narrow project and reference. No rule violations were reported in these states. | Review contrast and readability with user styles, high contrast settings and other browsers. |
| Keyboard and focus | Browser tests cover skip navigation, native controls, Escape and focus restoration, tab changes, editor interaction and dialog controls. No timer or drag-only workflow. | Check long sessions with keyboard only, switch access and screen reader virtual cursors. |
| Reflow and text | Tested the page for horizontal overflow at 320 CSS pixels across the project, source, trace, cases, editing, UML, API and settings. Inspected desktop captures of a method and multi-class challenge. | Repeat with 200% text scaling, browser zoom, text-spacing overrides, mobile keyboards and large custom drafts. |
| Equivalents and feedback | Named file buttons, text-labelled arrows, a numbered stack, variable tables and textual outcomes accompany the visual presentation. Buttons and counters use text. Help remains available in independent mode. | Listen to Java punctuation and live announcements using NVDA and VoiceOver. Check that the density and verbosity suit actual learners. |
| Errors and recovery | Wrong outcomes get targeted feedback. Unrecognised fragments remain unverified. File reset and local history deletion require explicit confirmation. Browser tests exercise draft reload and escape inserted text. | Test full storage, concurrent tabs, private mode limits and device interruption with learners. Download work that must survive profile loss. |

## Unresolved risks

A new seed can yield a familiar strategy. The log is a local aid and can be cleared, edited or affected by clock changes. The studio cannot detect off-page help, evaluate the quality of prose or accept arbitrary Java as correct. A valid but unfamiliar fragment requires review. File-processing tasks use bounded input and the UML view is a small dependency sketch. Real programs may involve larger APIs, concurrency and design alternatives outside the grammar. No learner trial, screen reader certification or instructor validation of full syllabus coverage has taken place.
