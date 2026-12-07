const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');

const dir = path.resolve(__dirname, '..');
const read = file => readFileSync(path.resolve(dir, file), 'utf8');
const course = runInNewContext(read('course.js') + '\nsystemsCourse');
const ids = new Set(course.lessons.map(lesson => lesson.id));
const assembly = JSON.parse(read('../assembly-lab/data/lessons.json'));
const assemblyIds = new Set(assembly.lessons.flatMap(chapter => chapter.steps.map(step => step.id)));

test('every lesson has a unique route, a worked trace and a changed example', () => {
  assert.equal(ids.size, course.lessons.length);
  for (const lesson of course.lessons) {
    assert.ok(course.chapters[lesson.chapter]);
    assert.match(lesson.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(lesson.example && lesson.steps.length && lesson.reason);
    assert.equal(new Set(lesson.options).size, lesson.options.length);
    assert.ok(lesson.options[lesson.answer]);
    for (const link of lesson.assembly || []) assert.ok(assemblyIds.has(link.id), link.id);
  }
});

test('each master skill has recall criteria and a route back to a lesson', () => {
  assert.equal(course.skills.length, 47);
  assert.equal(new Set(course.skills.map(s => s.title)).size, course.skills.length);
  for (const skill of course.skills) {
    assert.ok(skill.prompt && skill.model && skill.lessons.length);
    for (const id of skill.lessons) assert.ok(ids.has(id), id);
  }
});

test('interrupt lessons extend the course and keep saved workbook checklist indices intact', () => {
  assert.ok(ids.has('writes'));
  assert.equal(course.skills[41].lessons.at(-1), 'context-return');
  assert.deepEqual([...course.skills[37].lessons], ['writes']);
  const chapter = course.chapters.indexOf('Interrupts and context switches');
  const lessons = course.lessons.filter(lesson => lesson.chapter === chapter && lesson.sourcePage);
  assert.equal(lessons.length, 6);
  assert.equal(course.lectureResources[chapter].unit, 20);
  const recallLessons = new Set(course.skills.slice(38).flatMap(skill => [...skill.lessons]));
  for (const lesson of lessons) {
    assert.ok(recallLessons.has(lesson.id));
    assert.ok(Number.isInteger(lesson.sourcePage) && lesson.sourcePage >= 1 && lesson.sourcePage <= 29);
  }
  const trace = lessons.at(-1).trace;
  assert.equal(trace[0].active, 'Process stack');
  assert.ok(trace.some(frame => frame.active === 'Kernel stack'));
  assert.equal(trace.at(-1).active, 'Process stack');
  for (const frame of trace) assert.ok(frame.event && frame.process && frame.kernel);
});

test('every workbook exam item has an answer, explanation and remedial lesson', () => {
  assert.equal(course.exam.length, 20);
  for (const item of course.exam) {
    assert.equal(item.options.length, 4);
    assert.ok(item.options[item.answer] && item.reason && item.variation);
    assert.ok(ids.has(item.lesson), item.lesson);
  }
});

const guide = runInNewContext(read('sections.js') + '\nsystemsGuide');

test('each section maps its targets to a local lesson and a syllabus outcome', () => {
  assert.equal(guide.sections.length, course.chapters.length);
  assert.equal(guide.sections.length, 10);
  const mapped = new Set();
  for (const [n, section] of guide.sections.entries()) {
    const sectionIds = new Set(course.lessons.filter(l => l.chapter === n).map(l => l.id));
    assert.ok(section.overview && section.question && section.targets.length);
    for (const [task, lesson, outcome] of section.targets) {
      assert.ok(task && sectionIds.has(lesson) && guide.outcomes[outcome], task);
      mapped.add(outcome);
    }
    if (section.tryIt) assert.ok(sectionIds.has(section.tryIt.lesson) && section.tryIt.commands && section.tryIt.steps.length);
  }
  assert.equal(mapped.size, 14);
  assert.deepEqual([...mapped].sort(), Object.keys(guide.outcomes).sort());
});

test('every lesson has a visual with labelled values and an explanation', () => {
  const types = new Set(['memory', 'bits', 'compare', 'flow', 'trace']);
  assert.equal(course.lessons.length, 70);
  for (const { id, overview, visual, picture } of course.lessons) {
    assert.ok(overview && visual.title && visual.caption && types.has(visual.type), id);
    assert.ok(visual.columns.length >= 2 && visual.columns.every(Boolean), id);
    assert.ok(visual.rows.length >= 2 && visual.rows.every(row =>
      row.length === visual.columns.length && row.every(cell => typeof cell === 'string' && cell.length)), id);
    if (picture) {
      assert.ok(picture.title && picture.caption && picture.lanes.length, id);
      for (const lane of picture.lanes) assert.ok(lane.label && lane.cells.length && lane.cells.every(cell => cell.text), id);
    }
  }
});
