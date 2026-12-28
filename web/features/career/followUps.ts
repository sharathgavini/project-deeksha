import type { Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";
import { stageOf } from "./applications.ts";

const final = ["Accepted", "Rejected", "Withdrawn"];
// Applications in use whose follow-up date has come.
export function followUpsDue(records: Rec[], today: string) {
  const postings = new Set(
    children(records, "posting")
      .filter(active)
      .map((p) => p.id),
  );
  return children(records, "application").filter(
    (a) =>
      active(a) &&
      postings.has(a.parent!) &&
      !!a.body.followUp &&
      a.body.followUp <= today &&
      !final.includes(stageOf(records, a.id)?.body.stage ?? ""),
  );
}
