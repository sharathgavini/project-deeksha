import assert from "node:assert/strict";
import test from "node:test";
import { validChanges } from "../../src/contracts/records.ts";
import { missingLessons } from "../../web/features/learn/interview.ts";
import { startPractice } from "../../web/features/learn/practice.ts";
import { nextRecall } from "../../web/features/learn/schedule.ts";

test("Interview lessons import once, respecting edits and archives", () => {
  const topics = missingLessons([]);
  assert.equal(topics.length, 40);
  assert.equal(new Set(topics.map((t) => t.body.subject)).size, 10);
  assert(validChanges(topics));
  for (const { body } of topics) {
    assert(body.exercise && body.answer && body.cue.endsWith("?"));
    assert.equal(body.learned, "");
  }
  topics[0].archived = true;
  topics[1].body.title = "My revision";
  assert.deepEqual(missingLessons(topics), []);
  assert.equal(missingLessons(topics.slice(1)).length, 1);
});

test("First practice starts one lesson and preserves the original anchor on retries", () => {
  const [topic] = missingLessons([]);
  const [started] = startPractice(topic, "2026-01-01");
  assert(validChanges([started]));
  assert.equal(nextRecall(started.body.learned, []), "2026-01-02");
  assert.deepEqual(startPractice(started, "2026-01-03"), []);
  assert.deepEqual(
    startPractice({ ...topic, archived: true }, "2026-01-03"),
    [],
  );
  assert.deepEqual(
    startPractice(
      {
        ...topic,
        body: { ...topic.body, answer: undefined, exercise: undefined },
      },
      "2026-01-03",
    ),
    [],
  );
});
