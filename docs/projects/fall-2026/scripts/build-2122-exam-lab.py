#!/usr/bin/env python3
"""Build the self-contained CSCI 2122 lab from corrected source + live lecture banks."""
from pathlib import Path
import copy
import json
import re

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = 'https://ifcgit2024.github.io/my-portfolio/docs/projects/fall-2026/'
GROUPS = {1:'C',2:'BIT',3:'INT',4:'BIT',5:'MOD',6:'MOD',7:'MOD',8:'MEM',9:'LIST',10:'ASM',11:'FLOW',12:'FLOW',13:'PROC',14:'LAY',15:'LAY',16:'INLINE',17:'CACHE',18:'CACHE',19:'CACHE',20:'OS'}

def read(name):
    return json.loads((ROOT / 'data' / name).read_text())

def build():
    data = read('2122-exam-lab-source.json')
    metadata = read('2122-exam-lab-integration.json')
    manifest = read('2122-final-manifest.json')
    supplement = read('2122-final-supplement.json')['byUnit']
    data['integration'] = {'units':[], 'tools':metadata['tools'], 'aliases':metadata['aliases'], 'sourceRevision':metadata['generatedFrom'], 'coverage':metadata['coverage']}
    # Embed the same skill prompts and lesson titles that the Systems Lab uses.
    course_js = (ROOT.parent/'systems-lab'/'course.js').read_text().strip()
    course = json.loads(course_js.removeprefix('const systemsCourse = ').removesuffix(';'))
    steps = read('2122-professor-path.json')
    titles = {lesson['id']: lesson['title'] for lesson in course['lessons']}
    for kind in ('mcq', 'written'):
        numbers = [number for step in steps for number in step[kind]]
        expected = [int(question['number']) for question in data['brightspace'][kind]]
        if sorted(numbers) != sorted(expected):
            raise ValueError(f'Professor path has missing or repeated {kind} questions')
    if {i for step in steps for i in step['skills']} != set(range(len(course['skills']))):
        raise ValueError('Professor path must cover the full master checklist')
    if not all(lesson in titles for step in steps for lesson in step['lessons']):
        raise ValueError('Unknown Systems Lab lesson')
    data['professorPath'] = {
        'steps': steps, 'skills': course['skills'], 'lessonTitles': titles,
        'mixed': [dict(number=i, title=q['title'], lesson=q['lesson'])
                  for i, q in enumerate(course['exam'], start=1)]
    }
    figures = {key: text for step in steps for key, text in step.get('figures', {}).items()}
    for question in data['brightspace']['mcq'] + data['brightspace']['written']:
        if question['id'] in figures:
            question['figureText'] = figures[question['id']]
    for source in manifest['lectures']:
        unit = copy.deepcopy(source)
        number = unit['lecture']
        questions = read(f'2122-final-u{number}.json')['questions'] + supplement.get(str(number),[])
        if len(questions) != unit['count']:
            raise ValueError(f'Lecture {number}: expected {unit["count"]} questions, got {len(questions)}')
        unit['group'] = GROUPS[number]
        unit['originalCount'] = len(questions)
        unit['importedCount'] = sum(q['id'] != 'U06-009' for q in questions)
        unit['excludedAliases'] = ['U06-009'] if number == 6 else []
        unit['sourceUrl'] = BASE_URL + unit['sourceUrl'] if unit.get('sourceUrl','').startswith('resources/') else unit.get('sourceUrl')
        unit['questionListUrl'] = BASE_URL + f'csci2122-final.html?unit={number}#questions'
        for lesson in unit['walkthroughs']:
            lesson['url'] = 'https://ifcgit2024.github.io/my-portfolio/docs/projects/systems-lab/index.html#' + lesson['id']
        data['integration']['units'].append(unit)
        for q in questions:
            if q['id'] == 'U06-009':
                continue
            page = re.search(r'source PDF p\. (\d+)', q['source'])
            source_url = unit.get('sourceUrl')
            if source_url and page:
                source_url += '#page=' + page.group(1)
            data['questions'].append({
                'id':q['id'], 'group':GROUPS[number], 'skill':q['section'],
                'type':{'recall':'Recall','list':'List recall','application':'Application'}[q['kind']],
                'stem':q['question'],
                'options':[{'text':text,'correct':i==q['correct']} for i,text in enumerate(q['options'])],
                'answer':q['options'][q['correct']], 'explanation':q['explanation'],
                'anchor':q['source'], 'sourceUrl':source_url,
                'relation':'Portfolio lecture variant', 'origin':'portfolio',
                'lectureUnit':number, 'lectureTitle':unit['title'], 'caveat':'', 'seconds':60
            })
    for q in data['questions']:
        if not q.get('anchor'):
            q['anchor'] = 'Reading: ' + data['groups'][q['group']]['text']
    ids = [q['id'] for q in data['questions']]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate question IDs')
    for q in data['questions']:
        if sum(bool(o.get('correct')) for o in q['options']) != 1:
            raise ValueError('Invalid correct choice: ' + q['id'])
        if q['answer'] != next(o['text'] for o in q['options'] if o.get('correct')):
            raise ValueError('Answer text mismatch: ' + q['id'])
    template = (ROOT/'scripts'/'2122-exam-lab-template.html').read_text()
    payload = json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
    if template.count('__LAB_DATA__') != 1:
        raise ValueError('Template must have exactly one data placeholder')
    output = ROOT/'csci2122-exam-lab.html'
    output.write_text(template.replace('__LAB_DATA__',payload))
    print(json.dumps({'file':str(output), 'bytes':output.stat().st_size, 'mcq':len(data['questions']), 'ordinary':len(data['questions'])-len(data['reserved'])-sum(q['group']=='FLOAT' for q in data['questions']), 'written':len(data['written']), 'review_scored':sum(bool(q['key']) for q in data['brightspace']['mcq'])}))

if __name__ == '__main__':
    build()
