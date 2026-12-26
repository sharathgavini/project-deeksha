import type { Bodies, Rec } from "../../../src/trackTypes.ts";
import { day, shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { startPractice } from "./practice.ts";

// Blank when the topic is not scheduled or the last step is complete.
export function nextRecall(learned: string, logs: Bodies["log"][]) {
  if (!learned) return "";
  const recalls = logs.filter((l) => l.type === "Recall");
  const last = recalls.reduce((d, l) => (l.day > d ? l.day : d), "");
  if (last) {
    const latest = new Map(
      recalls
        .filter((l) => l.day === last)
        .map((l) => [l.direction, l.passed] as const),
    );
    if ([...latest.values()].includes(false)) return shift(last, 1);
  }
  return (
    [1, 3, 7, 14, 30].map((n) => shift(learned, n)).find((d) => d > last) ?? ""
  );
}

export const logsOf = (records: Rec[], topic: string) =>
  children(records, "log", topic);
export const dueOf = (records: Rec[], topic: Rec<"topic">) =>
  nextRecall(
    topic.body.learned,
    logsOf(records, topic.id)
      .filter(active)
      .map((l) => l.body),
  );
export const newLog = (
  topic: string,
  patch: Partial<Bodies["log"]>,
): Rec<"log"> => ({
  kind: "log",
  id: crypto.randomUUID(),
  parent: topic,
  archived: false,
  body: {
    type: "Attempt",
    day: day(),
    passed: true,
    independent: true,
    direction: "",
    minutes: null,
    note: "",
    ...(patch.type === "Recall" && (!patch.day || patch.day === day())
      ? { time: new Date(Date.now() + 19800000).toISOString().slice(11, 16) }
      : {}),
    ...patch,
  },
});
export function practiceChanges(
  topic: Rec<"topic">,
  patch: Partial<Bodies["log"]>,
) {
  const log = newLog(topic.id, patch);
  return [...startPractice(topic, log.body.day), log];
}

export const dueTopics = (records: Rec[]) =>
  children(records, "topic").filter((t) => {
    const due = active(t) && dueOf(records, t);
    return due && due <= day();
  });
