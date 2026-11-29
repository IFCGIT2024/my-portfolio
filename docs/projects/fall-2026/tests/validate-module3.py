#!/usr/bin/env python3
"""Content integrity and outline coverage checks for the Module 3 bank."""
from collections import Counter, defaultdict
from html.parser import HTMLParser
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
bank = json.loads((ROOT / 'data/2115-module3.json').read_text())
audit = json.loads((ROOT / 'data/2115-module3-audit.json').read_text())
questions = bank['questions']
expected = {'tm': 75, 'ram': 45, 'dec': 65, 'complexity': 105, 'npc': 60}
page_counts = {
    'Turing Machines.pdf': 28,
    'Random Access Machines(1).pdf': 23,
    'Computability and Undecidability.pdf': 21,
    'Complexity and Complexity Classes.pdf': 49,
    'NP-Completeness and The Halting Problem.pdf': 38,
}
assert len(questions) == bank['expectedCount'] == 350
assert Counter(q['lecture'] for q in questions) == expected
assert len(audit['coverage']) == 50
known_tags = {item['id'] for item in audit['coverage']}
assert len(known_tags) == 50
seen_ids, seen_questions = set(), set()
coverage = defaultdict(list)
for q in questions:
    assert q['id'] not in seen_ids, q['id']
    seen_ids.add(q['id'])
    normalized = re.sub(r'\s+', ' ', q['question'].strip().lower())
    assert normalized not in seen_questions, f'Duplicate stem: {q["id"]}'
    seen_questions.add(normalized)
    assert len(q['options']) == 4 and len(set(q['options'])) == 4, q['id']
    assert type(q['correct']) is int and 0 <= q['correct'] <= 3, q['id']
    assert q['kind'] in ('recall', 'application'), q['id']
    assert all(isinstance(q[k], str) and q[k].strip() for k in ('question', 'section', 'explanation', 'hint', 'sources')), q['id']
    assert all(isinstance(o, str) and o.strip() for o in q['options']), q['id']
    assert not re.search(r'\b(slides?|lecture|pdf|as shown above|pictured|diagram below)\b', q['question'], re.I), q['id']
    assert all(not re.search(r'^\s*(correct answer|answer)\s*:|[✓✅]', o, re.I) for o in q['options']), q['id']
    assert set(q['coverage']) <= known_tags and len(q['coverage']) == len(set(q['coverage'])), q['id']
    source = q['source']
    assert source['file'] in page_counts, q['id']
    assert source['pages'] and all(type(p) is int and 1 <= p <= page_counts[source['file']] for p in source['pages']), q['id']
    for tag in q['coverage']:
        coverage[tag].append(q['id'])
for item in audit['coverage']:
    assert item['questionIds'] == coverage[item['id']], item['id']
    assert item['count'] == len(coverage[item['id']]) >= 5, item['id']


class GuideParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.question_count = 0
        self.answer_count = 0
        self.options_count = 0
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        classes = attrs.get('class', '').split()
        self.question_count += 'guide-question' in classes
        self.answer_count += 'guide-answer' in classes
        self.options_count += 'guide-options' in classes


guide = GuideParser()
guide.feed((ROOT / 'module3-study-guide.html').read_text())
assert guide.question_count == guide.options_count == 350
assert guide.answer_count == 0
assert len(guide.ids) == len(set(guide.ids))
assert seen_ids <= set(guide.ids)
answers = GuideParser()
answers.feed((ROOT / 'module3-answer-key.html').read_text())
assert answers.answer_count == 350
assert answers.question_count == 0
assert len(answers.ids) == len(set(answers.ids))
assert {'answer-' + qid for qid in seen_ids} <= set(answers.ids)

print('PASS: 350 unique questions, four distinct choices each, valid keys and sources.')
print('PASS: all 50 outline bullets have at least five mapped questions.')
print('PASS: printable questions and answer key are separate, with 350 entries each.')
print('Lecture counts:', dict(Counter(q['lecture'] for q in questions)))
print('Question types:', dict(Counter(q['kind'] for q in questions)))
print('Answer positions:', dict(sorted(Counter('ABCD'[q['correct']] for q in questions).items())))
