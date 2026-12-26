import type { Rec } from "../../src/contracts/records.ts";

export const date = "2026-12-25";
export const entry = {
  id: "gym",
  title: "Gym",
  area: "Health",
  date,
  time: "09:00",
  status: "Pending",
  note: "",
};
export const pick = <K extends Rec["kind"]>(all: Rec[], kind: K) =>
  all.find((r) => r.kind === kind) as Rec<K>;
