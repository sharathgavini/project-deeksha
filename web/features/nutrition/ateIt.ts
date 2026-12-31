import type { Rec } from "../../../src/contracts/records.ts";
import { clockNow } from "../../shared/clock.ts";
import { day } from "../../shared/dates.ts";
import { children } from "../../shared/records.ts";

// The log of one planned portion, as planned. Its ID comes from the meal and
// its day, so a second tap or a lost answer never logs it twice.
export const ateId = ({ id, body }: Rec<"meal">) =>
  ["ate", id, body.day].join("-");
export const isSaved = ({ id }: Rec<"meal">, records: Rec[]) =>
  children(records, "meal").some((m) => m.id === id);
export function ateIt(meal: Rec<"meal">, records: Rec[]): Rec<"food"> {
  const { day: date, time, slot, meal: type, title, portions } = meal.body;
  const id = ateId(meal);
  // A shared meal, or one day of a repeat, is no record of its own.
  const pointed = !isSaved(meal, records);
  return {
    kind: "food",
    id: id.length <= 64 ? id : crypto.randomUUID(),
    parent: pointed ? null : meal.id,
    archived: false,
    body: {
      day: date,
      time: date === day() ? clockNow() : time,
      slot,
      ...(type && { meal: type }),
      title,
      portions,
      items: meal.body.items.map((i) => ({ ...i, portioned: true as const })),
      note: "",
      origin: "plan",
      ...(pointed && { dish: meal.id }),
    },
  };
}
