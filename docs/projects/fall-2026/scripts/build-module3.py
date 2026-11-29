#!/usr/bin/env python3
"""Build the printable Module 3 guide and coverage page from the reviewed bank."""
from collections import Counter
from html import escape
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK = json.loads((ROOT / 'data/2115-module3.json').read_text())
AUDIT = json.loads((ROOT / 'data/2115-module3-audit.json').read_text())
QUESTIONS = BANK['questions']


def e(value):
    return escape(str(value), quote=True)


def page(title, description, body):
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="{e(description)}">
  <title>{e(title)} · CSCI 2115</title>
  <link rel="stylesheet" href="style.css?v=2115-module3-1">
  <link rel="stylesheet" href="module3-guide.css?v=1">
</head>
<body>
  <a class="guide-skip" href="#main">Skip to content</a>
  <nav class="topbar"><a href="quiz.html?course=2115&amp;quiz=module3">← Module 3 practice</a><a href="index.html">Fall 2026 Hub</a></nav>
  <main id="main" class="shell guide-shell">{body}</main>
</body>
</html>
'''


def study_guide():
    body = f'''<header class="hero"><p class="eyebrow">CSCI 2115 · Module 3</p>
<h1>Computation &amp; complexity</h1><p>{len(QUESTIONS)} multiple-choice questions. Every question has one correct answer and four choices. Try the questions first; the answer key is on a separate page.</p>
<nav class="quiz-links" aria-label="Study resources"><a class="primary-button" href="quiz.html?course=2115&amp;quiz=module3">Interactive practice</a><a class="secondary-button" href="module3-answer-key.html">Separate answer key</a><a class="secondary-button" href="module3-coverage.html">Coverage &amp; review notes</a><button class="secondary-button print-action" onclick="window.print()" type="button">Print questions</button></nav>
<p class="guide-note">Notation: ε is the empty string; # denotes a blank or end marker when specified. Input size means encoded input length. Any special cost model or numerical convention is stated in its question.</p></header>
<nav class="guide-index" aria-label="Question groups">'''
    for group in BANK['lectureGroups']:
        count = sum(q['lecture'] == group['id'] for q in QUESTIONS)
        body += f'<a href="#{e(group["id"])}">{e(group["title"])} <span>{count}</span></a>'
    body += '</nav>'
    for group in BANK['lectureGroups']:
        qs = [q for q in QUESTIONS if q['lecture'] == group['id']]
        body += f'<section class="guide-group" id="{e(group["id"])}"><h2>{e(group["title"])}</h2>'
        last = None
        for q in qs:
            if q['section'] != last:
                body += f'<h3 class="guide-topic">{e(q["section"])}</h3>'
                last = q['section']
            body += f'<article class="guide-question" id="{e(q["id"])}"><h4>{e(q["id"])} <span>{e(q["kind"])}</span></h4><p class="guide-stem">{e(q["question"])}</p><ol type="A" class="guide-options">'
            body += ''.join(f'<li>{e(option)}</li>' for option in q['options'])
            body += '</ol></article>'
        body += '</section>'
    body += '<footer class="guide-footer"><a href="module3-answer-key.html">Open the separate answer key →</a><p>Source references and explanations appear in the answer key, after the questions have been attempted.</p></footer>'
    (ROOT / 'module3-study-guide.html').write_text(page('Module 3 study guide', '350 multiple-choice questions with a separate answer key.', body))


def answer_key():
    body = '''<header class="hero"><p class="eyebrow">CSCI 2115 · Module 3</p><h1>Answer key &amp; explanations</h1><p>Answer letters refer to the fixed A–D order in the printable study guide. Interactive practice can shuffle choices; it always scores the selected answer text correctly.</p><nav class="quiz-links"><a class="primary-button" href="module3-study-guide.html">Back to questions</a><button class="secondary-button print-action" onclick="window.print()" type="button">Print answer key</button></nav></header>'''
    for group in BANK['lectureGroups']:
        body += f'<section class="guide-group"><h2>{e(group["title"])}</h2>'
        for q in QUESTIONS:
            if q['lecture'] != group['id']:
                continue
            letter = chr(65 + q['correct'])
            body += f'<article class="guide-answer" id="answer-{e(q["id"])}"><h3><a href="module3-study-guide.html#{e(q["id"])}">{e(q["id"])}</a> · {letter}</h3><p class="answer-value">{e(q["options"][q["correct"]])}</p><p>{e(q["explanation"])}</p><p class="source-note">Source: {e(q["sources"])}</p></article>'
        body += '</section>'
    (ROOT / 'module3-answer-key.html').write_text(page('Module 3 answer key', 'Answers, explanations, and source references for all 350 Module 3 questions.', body))


def coverage_page():
    counts = Counter(q['lecture'] for q in QUESTIONS)
    kinds = Counter(q['kind'] for q in QUESTIONS)
    body = f'''<header class="hero"><p class="eyebrow">CSCI 2115 · Module 3</p><h1>Coverage &amp; review notes</h1><p>{len(QUESTIONS)} questions: {kinds['recall']} for recall and definitions, and {kinds['application']} for applying the ideas. Each of the 50 learning-objective and key-topic bullets is covered by at least five distinct questions.</p><nav class="quiz-links"><a class="primary-button" href="quiz.html?course=2115&amp;quiz=module3">Start practice</a><a class="secondary-button" href="module3-study-guide.html">Printable study guide</a></nav></header>
<section class="guide-panel"><h2>How coverage is counted</h2><p>A question can test more than one closely related bullet. The counts below list the actual question IDs, so overlap is visible. Questions include the supplied examples and additional concepts from the five PDFs. Sources are recorded with each answer; the question stems stand on their own.</p><p>All questions have exactly four options and a single correct answer. No question requires reading an unseen Turing-machine diagram.</p></section>'''
    for group in BANK['lectureGroups']:
        body += f'<section class="guide-panel"><h2>{e(group["title"])} <span class="count-badge">{counts[group["id"]]}</span></h2>'
        for category, title in [('objective', 'Learning objectives'), ('topic', 'Key topics')]:
            body += f'<h3>{title}</h3><div class="study-table-wrap"><table class="study-table coverage-table"><thead><tr><th>Bullet</th><th>Questions</th></tr></thead><tbody>'
            for item in AUDIT['coverage']:
                if item['lecture'] != group['id'] or item['category'] != category:
                    continue
                links = ', '.join(f'<a href="module3-study-guide.html#{e(qid)}">{e(qid)}</a>' for qid in item['questionIds'])
                body += f'<tr><td>{e(item["label"])}</td><td><details><summary>{item["count"]} questions</summary><p>{links}</p></details></td></tr>'
            body += '</tbody></table></div>'
        body += '</section>'
    body += '<section class="guide-panel"><h2>Examples and additional topics</h2><ul>'
    for item in AUDIT['exampleCoverage']:
        body += f'<li>{e(item)}</li>'
    body += '</ul></section><section class="guide-panel"><h2>Clarifications used in the answers</h2><p>Some source statements need a qualification, or have a typographical inconsistency. The bank uses the following interpretations.</p>'
    for note in AUDIT['sourceCorrections']:
        body += f'<article class="review-note"><h3>{e(note["title"])}</h3><p>{e(note["detail"])}</p><p class="source-note">{e(note["source"])}</p></article>'
    body += '</section><section class="guide-panel"><h2>Review record</h2><ul>'
    body += ''.join(f'<li>{e(item)}</li>' for item in AUDIT['reviewChecks'])
    body += '</ul><p class="muted">Based on the five supplied PDFs. This bank is a study resource; it does not claim to predict the exam.</p>'
    for source in AUDIT.get('externalReferences', []):
        body += f'<p class="source-note">Additional verification: <a href="{e(source["url"])}">{e(source["title"])}</a>. Checked {e(source["checkedDate"])}.</p>'
    body += '</section>'
    (ROOT / 'module3-coverage.html').write_text(page('Module 3 topic coverage', 'A complete mapping of all 50 outline bullets to reviewed multiple-choice questions.', body))


if __name__ == '__main__':
    assert len(QUESTIONS) == BANK['expectedCount'] == 350
    assert len(AUDIT['coverage']) == 50
    assert all(item['count'] >= 5 for item in AUDIT['coverage'])
    study_guide()
    answer_key()
    coverage_page()
    print('Built study guide, separate answer key, and coverage page for 350 questions.')
