import { settled, type Rec } from "../../../src/trackTypes.ts";
import { shortDate } from "../../shared/dates.ts";
import { active } from "../../shared/records.ts";
import { starts } from "./applications.ts";

export const indiaClock = (at: number) =>
  new Date(at).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
export const clock = (r: Rec<"round">) => indiaClock(starts(r));
export const indiaDay = (r: Rec<"round">) =>
  new Date(starts(r) + 19800000).toISOString().slice(0, 10);
const ends = (r: Rec<"round">) => starts(r) + r.body.minutes * 60000;
export const upcoming = (r: Rec<"round">) =>
  active(r) &&
  r.body.outcome === "Scheduled" &&
  settled(r.body) &&
  ends(r) > Date.now();
export function when(r: Rec<"round">) {
  const b = r.body;
  if (!settled(b))
    return shortDate(b.day) + " · " + b.time + " " + b.zone + " · Check time";
  const local = indiaDay(r) === b.day && clock(r) === b.time;
  return (
    shortDate(b.day) +
    " · " +
    (b.fold ? b.fold.toLowerCase() + " " : "") +
    b.time +
    (local
      ? " IST"
      : " " +
        b.zone +
        " (" +
        shortDate(indiaDay(r)) +
        ", " +
        clock(r) +
        " IST)") +
    " · " +
    b.minutes +
    " min"
  );
}
