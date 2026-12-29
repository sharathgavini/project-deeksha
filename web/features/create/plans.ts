// What is planned for content: work on it, and its post on each platform.
import type { Item } from "../../../src/contracts/plan.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { active } from "../../shared/records.ts";

export type Planned = Rec<"session"> | Rec<"post">;
export type Plan = { content: Rec<"content">; plan: Planned };

// Of content in use, in the order of day and time.
export function plansOf(records: Rec[]): Plan[] {
  const contents = new Map(
    records.flatMap((r) =>
      r.kind === "content" && active(r) ? [[r.id, r] as const] : [],
    ),
  );
  return records
    .flatMap((plan) => {
      if ((plan.kind !== "session" && plan.kind !== "post") || !active(plan))
        return [];
      const content = contents.get(plan.parent!);
      return content ? [{ content, plan }] : [];
    })
    .sort((a, b) => order(a.plan).localeCompare(order(b.plan)));
}
const order = ({ body }: Planned) => body.day + " " + body.time;

export const isOpen = (p: Planned) =>
  p.kind === "session" ? !p.body.done : !p.body.published;
export const whatOf = (p: Planned) =>
  p.kind === "session" ? p.body.type : "Post on " + p.body.platform;
// Only a person says that something was published. A day that passes does not.
export const isOverdue = (p: Planned, today: string) =>
  p.kind === "post" && isOpen(p) && !!p.body.day && p.body.day < today;

// Rows of Today and Planner. They are completed in Create.
export const planItems = (records: Rec[]): Item[] =>
  plansOf(records)
    .filter(({ plan }) => isOpen(plan) && plan.body.day)
    .map(({ content, plan }) => ({
      id: plan.kind + "-" + plan.id,
      title: whatOf(plan) + " · " + content.body.title,
      area: "Create",
      date: plan.body.day,
      time: plan.body.time,
      status: "Pending",
      note: "",
      ...(plan.kind === "session" &&
        plan.body.minutes && { timing: { minutes: plan.body.minutes } }),
    }));

export const emptyContent = (title: string): Bodies["content"] => ({
  ...{ title, stage: "Idea", concept: "", channel: "", format: "" },
  ...{ references: "", script: "", shots: [], location: "", gear: "" },
  caption: "",
});

// One shot for each line. A line that was there keeps its tick.
export function shotsFrom(text: string, before: Bodies["content"]["shots"]) {
  const left = [...before];
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = left.findIndex((s) => s.text === line);
      return at < 0 ? { text: line, done: false } : left.splice(at, 1)[0];
    });
}

// Everything a search in Create looks through.
export const textOf = ({ body: b }: Rec<"content">, plans: Planned[]) =>
  [
    ...[b.title, b.concept, b.channel, b.format, b.references, b.script],
    ...[b.location, b.gear, b.caption, ...b.shots.map((s) => s.text)],
    ...plans.flatMap((p) => [
      whatOf(p),
      p.body.note,
      p.kind === "post" ? p.body.lessons : "",
    ]),
  ]
    .join("\n")
    .toLowerCase();
