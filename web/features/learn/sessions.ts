// Study sessions are entries of the agenda with a link to a topic, so Learn,
// Today and Planner show the same ones. A study plan only lists them in order.
import type { Item } from "../../../src/contracts/plan.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { shift } from "../../shared/dates.ts";
import { newId } from "../../shared/newId.ts";
import { active, children } from "../../shared/records.ts";
import { blockArea } from "../planner/area.ts";
import { dueFrom, reviewSteps, type Topics } from "./schedule.ts";

// What a form asks about one session.
export type SessionDraft = {
  topic: string;
  objective: string;
  date: string;
  time: string;
  minutes: number;
  material: string;
};
export const usualMinutes = 25;

export const linksOf = (records: Rec[], entry: string) =>
  children(records, "study").filter((r) => active(r) && r.body.entry === entry);
export const topicsOf = (records: Rec[], entry: string) => {
  const ids = new Set(linksOf(records, entry).map((l) => l.parent));
  return children(records, "topic").filter((t) => ids.has(t.id));
};
// The link of a session that was planned in Learn.
export const plannedLink = (records: Rec[], entry: string) =>
  linksOf(records, entry).find((l) => l.body.material !== undefined);
export const isRevision = (item: Item) =>
  /^(revise|revision|recall)\b/i.test(item.title.trim());

const titleOf = (topic?: Rec<"topic">) =>
  // An entry holds more than a topic, so nothing is ever cut.
  topic ? "Study: " + topic.body.title : "Study session";

export function draftOf(
  records: Rec[],
  item?: Item,
  topic?: Rec<"topic">,
): SessionDraft {
  const link =
    item && (plannedLink(records, item.id) ?? linksOf(records, item.id)[0]);
  return {
    topic: link?.parent ?? topic?.id ?? "",
    objective: item?.note ?? "",
    date: item?.date ?? "",
    time: item?.time ?? "",
    minutes: item?.timing?.minutes ?? topic?.body.minutes ?? usualMinutes,
    material: link?.body.material ?? "",
  };
}

// The entry and its link as they are saved. What was logged, its state and its
// other links stay as they are.
export function sessionChanges(
  records: Rec[],
  draft: SessionDraft,
  item?: Item,
): { item: Item; changes: Rec[] } {
  const topics = new Map(children(records, "topic").map((t) => [t.id, t]));
  const topic = topics.get(draft.topic);
  const id = item?.id ?? newId("entry");
  const all = children(records, "study").filter((r) => r.body.entry === id);
  const old = plannedLink(records, id) ?? linksOf(records, id)[0];
  const moved = item && (item.date !== draft.date || item.time !== draft.time);
  const longer = item?.timing?.minutes !== draft.minutes;
  // A block of the usual workday that was changed by hand is an exception.
  const usual = item?.kind === "routine" || item?.kind === "custom";
  const kind = usual
    ? moved || longer
      ? "custom"
      : item.kind
    : draft.date && draft.time
      ? "block"
      : undefined;
  const { kind: _, ...rest } = item ?? {
    ...{ id, title: titleOf(topic), area: "Learn", status: "Pending" as const },
    kind: undefined,
  };
  const named =
    !item || (old && item.title === titleOf(topics.get(old.parent!)));
  const next: Item = {
    ...rest,
    title: named
      ? titleOf(topic)
      : usual && longer
        ? item.title.replace(/ · (?:optional|\d+ min)$/, "")
        : item.title,
    note: draft.objective,
    date: draft.date,
    time: draft.time,
    timing: { ...item?.timing, minutes: draft.minutes },
    ...(kind && { kind }),
  };
  const changes: Rec[] = [];
  if (old && old.parent !== draft.topic)
    changes.push({ ...old, archived: true });
  if (draft.topic) {
    // A block and a topic have one link for good, also after it was removed.
    const link = all.find((l) => l.parent === draft.topic);
    changes.push({
      ...{ kind: "study", id: link?.id ?? newId("study") },
      ...{ parent: draft.topic, archived: false },
      body: { entry: id, material: draft.material },
    });
  }
  return { item: next, changes };
}

// Without a day it waits in Learn and in Planner, with its topic and minutes.
export function unscheduled(item: Item): Item {
  const { kind, ...rest } = item;
  return {
    ...rest,
    date: "",
    time: "",
    ...((kind === "routine" || kind === "custom") && {
      kind: "custom" as const,
    }),
  };
}

export type SessionState = "Completed" | "Skipped" | "Overdue" | "Planned";
export const stateOf = (item: Item, today: string): SessionState =>
  item.status === "Done"
    ? "Completed"
    : item.status === "Skipped"
      ? "Skipped"
      : item.date && item.date < today
        ? "Overdue"
        : "Planned";

export type Review = {
  topic: Rec<"topic">;
  date: string;
  // Only one whose day has come can be answered.
  state: "Overdue" | "Due" | "Planned";
};
// The next review of each topic, and the ones that follow when it goes well.
export function reviewsOf(
  topics: Rec<"topic">[],
  counts: Topics,
  today: string,
): Review[] {
  return topics.filter(active).flatMap((topic) => {
    const next = dueFrom(counts, topic);
    if (!next) return [];
    const from = next > today ? next : today;
    return [
      {
        ...{ topic, date: next },
        state: next < today ? "Overdue" : next === today ? "Due" : "Planned",
      },
      ...reviewSteps
        .map((n) => shift(topic.body.learned, n))
        .filter((date) => date > from)
        .map((date) => ({ topic, date, state: "Planned" as const })),
    ] as Review[];
  });
}

export const isStudy = (item: Item) =>
  blockArea(item) === "Learn" && !item.removed && item.kind !== "goal";

// Everything a plan lists, in its order, as far as it is here.
export const sessionsOf = (plan: Bodies["studyPlan"], items: Item[]) => {
  const all = new Map(items.map((i) => [i.id, i]));
  return plan.sessions.flatMap((id) => all.get(id) ?? []);
};
export const planOf = (records: Rec[], entry: string) =>
  children(records, "studyPlan").find(
    (p) => active(p) && p.body.sessions.includes(entry),
  );

// Archiving takes out what is still to do. Completed and skipped sessions and
// all practice stay where they are.
export function archivePlan(
  plan: Rec<"studyPlan">,
  items: Item[],
  today: string,
) {
  const gone = sessionsOf(plan.body, items).filter(
    (i) => i.status === "Pending" && !i.removed,
  );
  return {
    items: gone.map((i) => ({ ...i, removed: today })),
    plan: {
      ...plan,
      archived: true,
      body: { ...plan.body, away: gone.map((i) => i.id) },
    },
  };
}
// Brings back what archiving took out, and nothing that was removed by hand.
export function restorePlan(plan: Rec<"studyPlan">, items: Item[]) {
  const away = new Set(plan.body.away);
  return {
    items: sessionsOf(plan.body, items)
      .filter((i) => i.removed && away.has(i.id))
      .map(({ removed: _, ...i }): Item => i),
    plan: { ...plan, archived: false, body: { ...plan.body, away: [] } },
  };
}
