import type { Item } from "../../../src/contracts/plan.ts";
import type { Category } from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { hours, rideText } from "./rideFigures.ts";
import { symptomText } from "./symptoms.ts";

export const kinds = {
  ride: "ride",
  ftp: "FTP",
  goal: "goal",
  sleep: "sleep",
  symptom: "symptom",
} as const;
export type Kind = keyof typeof kinds;
export type Open =
  | { kind: Kind; id?: string }
  | { kind: "exercise"; id: string; category: Category };
export type Props = Track & { items: Item[]; open: (what: Open) => void };
export const label = (r: Rec) =>
  r.kind === "ride"
    ? shortDate(r.body.day) + " · " + rideText(r.body)
    : r.kind === "ftp"
      ? shortDate(r.body.day) + " · " + r.body.watts + " W"
      : r.kind === "sleep"
        ? shortDate(r.body.day) + " · " + hours(r.body.minutes)
        : r.kind === "symptom"
          ? shortDate(r.body.day) + " · " + symptomText(r.body)
          : r.kind === "goal"
            ? r.body.metric
            : "";
export const figure = (metric: Rec<"goal">["body"]["metric"], value: number) =>
  metric === "Sleep" || metric === "Ride time" ? hours(value) : String(value);
export const latest = <K extends "ride" | "ftp" | "sleep" | "symptom">(
  records: Rec[],
  kind: K,
) =>
  (children(records, kind) as Rec<"ride" | "ftp" | "sleep" | "symptom">[])
    .filter(active)
    .reverse()
    .sort((a, b) => b.body.day.localeCompare(a.body.day)) as Rec<K>[];
