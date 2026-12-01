"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");

function readData(name) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, "../data", name), "utf8"));
}

for (const course of [2122, 2134]) {
  test("CSCI " + course + " coverage matches the question references in every PDF", () => {
    const systems = course === 2122;
    const manifest = readData(course + "-final-manifest.json");
    const supplement = systems ? readData("2122-final-supplement.json").byUnit : {};
    const marker = systems ? /source PDF p\. ([\d, –-]+)/ : /PDF page\(s\) ([\d, –-]+)/;
    const files = new Set();
    let questionCount = 0;
    let pdfPages = 0;

    for (const section of manifest.lectures) {
      assert.match(section.sourceFile, /\.pdf$/);
      assert.ok(!files.has(section.sourceFile));
      files.add(section.sourceFile);
      const prefix = systems ? "-final-u" : "-final-l";
      const numbered = readData(course + prefix + section.lecture + ".json").questions;
      const questions = numbered.concat(supplement[section.lecture] || []);
      const cited = new Set();
      const kinds = { recall: 0, list: 0, application: 0 };
      for (const q of questions) {
        kinds[q.kind]++;
        const match = q.source.match(marker);
        assert.ok(match, q.id + " needs a source page");
        for (const part of match[1].trim().split(",")) {
          const span = part.trim().match(/^(\d+)(?:[-–](\d+))?$/);
          assert.ok(span, q.id + " has an invalid source range");
          const start = Number(span[1]);
          const end = Number(span[2] || span[1]);
          assert.ok(start >= 1 && start <= end && end <= section.pages, q.id);
          for (let page = start; page <= end; page++) cited.add(page);
        }
      }

      const pageNumbers = Array.from({ length: section.pages }, (_, index) => index + 1);
      assert.deepEqual(section.uncovered, pageNumbers.filter(page => !cited.has(page)), section.sourceFile);
      assert.deepEqual(section.kinds, kinds);
      assert.deepEqual(new Set(section.topics), new Set(questions.map(q => q.section)));
      assert.equal(section.count, questions.length);
      questionCount += questions.length;
      pdfPages += section.pages;
    }

    assert.equal(questionCount, manifest.expectedCount);
    assert.equal(pdfPages, manifest.totalPages);
  });
}
