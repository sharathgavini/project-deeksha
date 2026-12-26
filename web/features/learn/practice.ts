import type { Rec } from "../../../src/contracts/records.ts";

// Write alongside the first log so the study date and attempt commit together.
export function startPractice(
  topic: Rec<"topic">,
  learned: string,
): Rec<"topic">[] {
  if (topic.archived || topic.body.learned || topic.body.answer === undefined)
    return [];
  return [{ ...topic, body: { ...topic.body, learned } }];
}
