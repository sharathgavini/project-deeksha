import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";

// What an archived food record is called.
export const recordLabel = (r: Rec) =>
  "title" in r.body
    ? r.body.title
    : r.kind === "intake"
      ? "Targets from " + shortDate(r.body.from)
      : "";
