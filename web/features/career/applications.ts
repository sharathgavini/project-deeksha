import type { Item } from "../../../src/contracts/plan.ts";
import { settled } from "../../../src/contracts/career.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { instant, instants } from "../../../src/contracts/zones.ts";
import { indiaIso } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";

// Latest by date. Entries on the same date keep the order they were added.
export function stageOf(records: Rec[], application: string) {
  return children(records, "stage", application)
    .filter(active)
    .sort((a, b) => a.body.day.localeCompare(b.body.day))
    .at(-1);
}

export const starts = (r: Rec<"round">) =>
  instant(r.body.day, r.body.time, r.body.zone, r.body.fold);
// Rounds with a time to check have no exact moment, so sort by the saved clock.
export const roundOrder = (r: Rec<"round">) =>
  settled(r.body)
    ? starts(r)
    : Date.parse(r.body.day + "T" + r.body.time + ":00Z");
export const timeIssue = ({ body: b }: Rec<"round">) =>
  settled(b)
    ? ""
    : `${b.time} ${instants(b.day, b.time, b.zone).length === 2 ? "happens twice" : "does not exist"} in ${b.zone} that day. Edit the round to check the time.`;

export type Appointment = { round: Rec<"round">; item: Item };
// Scheduled interviews in IST, with or without a linked preparation block. One
// whose time needs checking stays on its saved day.
export function appointments(records: Rec[]): Appointment[] {
  const applications = new Map(
    children(records, "application").map((r) => [r.id, r]),
  );
  const postings = new Map(children(records, "posting").map((r) => [r.id, r]));
  return children(records, "round").flatMap((round) => {
    const application = applications.get(round.parent!);
    const posting = postings.get(application?.parent ?? "");
    if (
      !application ||
      !posting ||
      ![round, application, posting].every(active) ||
      round.body.outcome !== "Scheduled"
    )
      return [];
    const name = round.body.title + " · " + posting.body.company;
    const local = settled(round.body) && indiaIso(starts(round));
    return [
      {
        round,
        item: {
          id: "round-" + round.id,
          title: local ? name : "Check time: " + name,
          area: "Career",
          date: local ? local.slice(0, 10) : round.body.day,
          time: local ? local.slice(11, 16) : "",
          status: "Pending",
          note: "",
          timing: { minutes: round.body.minutes },
        },
      },
    ];
  });
}
