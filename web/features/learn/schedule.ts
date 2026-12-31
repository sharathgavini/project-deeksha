import type { TopicLogs } from "../../../src/contracts/history.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { day, indiaIso, shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { startPractice } from "./practice.ts";
import { newId } from "../../shared/newId.ts";

// Days after learning on which a topic is reviewed.
export const reviewSteps = [1, 3, 7, 14, 30];
// After the initial steps, anchor the next review to actual recall, even if late.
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
    reviewSteps.map((n) => shift(learned, n)).find((d) => d > last) ??
    shift(last, 30)
  );
}

export const logsOf = (records: Rec[], topic: string) =>
  children(records, "log", topic);
// All that the list of topics says about their logs. A recall before the latest
// day of recalls no longer decides when the next one is.
export function countLogs(logs: Rec<"log">[]): TopicLogs {
  const live = logs.filter(active);
  const recalls = live.filter((l) => l.body.type === "Recall");
  const last = recalls.reduce((d, l) => (l.body.day > d ? l.body.day : d), "");
  return {
    attempts: live.length - recalls.length,
    recalls: recalls.filter((l) => l.body.day === last),
  };
}
// The counts of every topic, which come with the account and follow each save.
export type Topics = Record<string, TopicLogs>;
export const dueFrom = (topics: Topics, topic: Rec<"topic">) =>
  nextRecall(
    topic.body.learned,
    (topics[topic.id]?.recalls ?? []).map((l) => l.body),
  );
// The same from all logs of the topic.
export const dueOf = (records: Rec[], topic: Rec<"topic">) =>
  dueFrom({ [topic.id]: countLogs(logsOf(records, topic.id)) }, topic);
const newLog = (topic: string, patch: Partial<Bodies["log"]>): Rec<"log"> => ({
  kind: "log",
  id: newId("log"),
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
      ? { time: indiaIso(Date.now()).slice(11, 16) }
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

// Without counts, the records have to hold every log.
export const dueTopics = (records: Rec[], topics?: Topics) =>
  children(records, "topic").filter((t) => {
    const due = active(t) && (topics ? dueFrom(topics, t) : dueOf(records, t));
    return due && due <= day();
  });
