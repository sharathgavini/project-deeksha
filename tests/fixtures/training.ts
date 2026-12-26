import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";

// A Saturday. The week runs 21 to 27 December.
export const today = "2026-12-26";
export const make = <K extends Rec["kind"]>(
  kind: K,
  id: string,
  body: Rec<K>["body"],
  parent: string | null = null,
) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
export const ride = (id: string, day: string, patch = {}) =>
  make("ride", id, {
    day,
    time: "",
    km: null,
    minutes: null,
    power: null,
    entry: "",
    note: "",
    ...patch,
  });
export const sleep = (day: string, minutes: number, patch = {}) =>
  make("sleep", "sleep-" + day, {
    day,
    minutes,
    bed: "",
    wake: "",
    quality: null,
    note: "",
    ...patch,
  });
export const item = (
  id: string,
  date: string,
  patch: Partial<Item> = {},
): Item => ({
  id,
  title: "Gym",
  area: "Health",
  date,
  time: "09:00",
  status: "Pending",
  note: "",
  kind: "block",
  timing: { minutes: 90 },
  ...patch,
});
