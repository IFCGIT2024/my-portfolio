#!/usr/bin/env python3
"""Check source corrections, scoring invariants, reserved pools and local links."""
from pathlib import Path
import json
import re
from urllib.parse import urlparse, unquote
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[2]
page = ROOT/'csci2122-exam-lab.html'
html = page.read_text()
match = re.search(r'<script id="data" type="application/json">(.*?)</script>',html,re.S)
assert match, 'Missing embedded data'
data = json.loads(match.group(1))
questions = {q['id']:q for q in data['questions']}
written = {q['id']:q for q in data['written']}
assert len(questions) == len(data['questions']) == 1701
assert len(written) == 66
assert len(data['review']) == 62
assert len(data['brightspace']['mcq']) == 41
assert len(data['brightspace']['written']) == 5
assert len(data['integration']['units']) == 20
assert sum(q.get('origin') == 'portfolio' for q in questions.values()) == 951
assert len(data['reserved']) == len(set(data['reserved'])) == 150
assert len(data['writtenReserved']) == len(set(data['writtenReserved'])) == 15
assert len([q for q in questions.values() if q['id'] not in data['reserved'] and q['group'] != 'FLOAT']) == 1533
assert len([q for q in questions.values() if q['group'] == 'FLOAT']) == 18
for q in questions.values():
    correct = [o for o in q['options'] if o.get('correct')]
    assert len(correct) == 1, q['id']
    assert correct[0]['text'] == q['answer'], q['id']
    assert q['group'] in data['groups'] and q['explanation'] and q['anchor'], q['id']
    assert len(set(o['text'] for o in q['options'])) == len(q['options']), q['id']
for exam in data['exams']:
    assert len(set(exam['mcq'])) == 50 and len(set(exam['written'])) == 5
    assert set(exam['mcq']).issubset(questions) and set(exam['mcq']).issubset(data['reserved'])
    assert set(exam['written']).issubset(written) and set(exam['written']).issubset(data['writtenReserved'])
    assert not any(questions[q]['group'] == 'FLOAT' for q in exam['mcq'])

review = {q['number']:q for q in data['brightspace']['mcq']}
expected = {1:'E',6:None,9:'C',11:'D',12:'B',13:None,16:None,21:'B',29:None,32:None,34:None,35:None,39:None,40:'C',41:'B'}
assert sum(q['key'] is not None for q in review.values()) == 33
assert {n for n,q in review.items() if q['key'] is None} == {6,13,16,29,32,34,35,39}
cards = {q['number']:q for q in data['review'] if q['doc'] == 'FINAL'}
for n,key in expected.items():
    assert review[n]['key'] == cards[n]['key'] == key, n
    assert review[n]['answer'] == cards[n]['answer'], n
    assert review[n]['steps'] and review[n]['sourceRef'], n
assert '0xFFFFFBFF' in review[13]['answer']
assert (~(1 << (42 & 31)) & 0xffffffff) == 0xfffffbff
assert (-1 & 127) == 127 and (-1-int(-1/128)*128) == -1
assert 'III' in review[40]['answer'] and '#page=15' in review[40]['url']
assert 'B' in review[41]['answer']
assert 'Display representation only' == questions['SYS-001']['answer']
assert 'SYS-001' in data['invalidatedResponses']
for q in data['brightspace']['mcq']+data['brightspace']['written']:
    assert q['images'] and q['originalText']
    pool = questions if q['id'].startswith('BR-MCQ') else written
    assert all(id in pool for id in q['related']),q['id']
    assert all(image.startswith('data:image/') for image in q['images']),q['id']
assert 'A4 has strong historical textbook reuse' not in html
assert '__LAB_DATA__' not in html
assert 'function examTotal' in html and 'revisionExcluded' in html

# Each original has one route in the guided review. All checklist and mixed-exam targets resolve.
guided = data['professorPath']
steps = guided['steps']
assert len({s['id'] for s in steps}) == len(steps)
for kind in ('mcq', 'written'):
    assigned = [n for s in steps for n in s[kind]]
    assert sorted(assigned) == sorted(int(q['number']) for q in data['brightspace'][kind])
assert {i for s in steps for i in s['skills']} == set(range(len(guided['skills'])))
lessons = {lesson for step in steps for lesson in step['lessons']}
assert lessons == set(guided['lessonTitles'])
assert all(q['lesson'] in lessons for q in guided['mixed'])
assert [q['number'] for q in guided['mixed']] == list(range(1, 21))

# The native course uses the same topics, originals and lesson targets as the portable guide.
index_text = (ROOT.parent/'systems-lab'/'review-index.js').read_text()
index = json.loads(index_text.split('const reviewIndex = ', 1)[1].strip().removesuffix(';'))
pairs = [(q['kind'], q['number']) for q in index['questions']]
assert len(pairs) == len(set(pairs)) == 46
assert all(q['lesson'] in guided['lessonTitles'] for q in index['questions'])
assert len(index['topics']) == len(steps) == 17
assert all('trace-lab.html' not in url for url in index['tools'].values())
# Whitespace and letter case do not create a distinct multiple-choice stem.
assert len({' '.join(q['stem'].split()).casefold() for q in questions.values()}) == len(questions)

class Links(HTMLParser):
    def __init__(self): super().__init__();self.values=[]
    def handle_starttag(self,tag,attrs):
        self.values.extend(value for key,value in attrs if key in ('href','src') and value)

for target in [page,ROOT/'index.html',ROOT/'csci2122-final.html',REPO/'index.html']:
    links=Links();links.feed(target.read_text())
    for url in links.values:
        if url.startswith(('data:','#','mailto:','javascript:')):continue
        parsed=urlparse(url)
        if parsed.scheme or parsed.netloc:continue
        path=(target.parent/unquote(parsed.path)).resolve()
        assert path.exists(),(str(target),url)

print('Validated 1,701 authored MCQs, 66 written problems, 41+5 originals, 15 corrected keys, reserved mocks and local navigation links.')
