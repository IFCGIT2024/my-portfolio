'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

for (const course of ['2122', '2134']) {
  const { restoreSession } = require('../csci' + course + '-final-core.js');
  const current = new Map([['a', {}], ['b', {}]]);
  const saved = {
    ids: ['a', 'old', 'b'],
    index: 1,
    responses: { a: 2, old: 1 },
    seed: 9,
    shuffle: true,
    finished: false
  };

  test(course + ' resumes the next surviving question and keeps retained answers', () => {
    const restored = restoreSession(saved, current);
    assert.deepEqual(restored, { ...saved, ids: ['a', 'b'], index: 1, responses: { a: 2 } });
    assert.deepEqual(saved.ids, ['a', 'old', 'b']);
    assert.equal(restoreSession(restored, current), restored);
  });

  test(course + ' restores the final surviving position in a completed quiz', () => {
    const finished = { ...saved, ids: ['b', 'a', 'old'], index: 2, finished: true };
    assert.deepEqual(restoreSession(finished, current), {
      ...finished, ids: ['b', 'a'], index: 1, responses: { a: 2 }
    });
  });

  test(course + ' rejects corrupt or fully retired quizzes', () => {
    assert.equal(restoreSession(saved, new Map()), null);
    assert.equal(restoreSession({ ...saved, index: 9 }, current), null);
    assert.equal(restoreSession({ ...saved, responses: { a: 6 } }, current), null);
    assert.equal(restoreSession({ ...saved, responses: [] }, current), null);
    assert.equal(restoreSession({ ...saved, ids: ['a', 'old', 'old'] }, current), null);
  });
}
