import { plural } from "../../shared/plural.ts";
import { hours } from "./rideFigures.ts";

export type Line = { name: string; value: string; note: string };
type Known = {
  km: number | null;
  minutes: number | null;
  // What was logged, the blocks that were finished, and those without a log.
  rides: number | null;
  rideBlocks: number;
  rideUnlogged: number;
  gym: number | null;
  gymBlocks: number;
  gymUnlogged: number;
  rehab: { done: number; prescribed: number; partial: number };
  sleep: number | null;
  ftp: number | null;
};

// A finished block and its log are the same training, so only a block without
// a log is told.
const beyond = (unlogged: number) =>
  unlogged > 0 && `${unlogged} more not logged`;
const note = (...parts: (string | false | null)[]) =>
  parts.filter(Boolean).join(" · ");

/** One figure for each line, and the names of what has none. */
export function summary(k: Known) {
  const lines: Line[] = [];
  const missing: string[] = [];
  const time = k.minutes !== null && hours(k.minutes);
  if (k.rides) {
    const count = plural(k.rides, "ride");
    lines.push({
      name: "Cycling",
      value: k.km === null ? count : k.km + " km",
      note: note(
        "This week",
        k.km !== null && count,
        time,
        beyond(k.rideUnlogged),
      ),
    });
  } else if (k.rideBlocks)
    lines.push({
      name: "Cycling",
      value: k.rideBlocks + " done",
      note: "This week · distance not logged",
    });
  else missing.push("Cycling");
  if (k.gym)
    lines.push({
      name: "Gym",
      value: plural(k.gym, "session"),
      note: note("This week", beyond(k.gymUnlogged)),
    });
  else if (k.gymBlocks)
    lines.push({
      name: "Gym",
      value: k.gymBlocks + " done",
      note: "This week · sets not logged",
    });
  else missing.push("Gym");
  if (k.rehab.prescribed)
    lines.push({
      name: "Rehab",
      value: `${k.rehab.done} of ${k.rehab.prescribed}`,
      note: note(
        "Last 7 days",
        k.rehab.partial > 0 && k.rehab.partial + " partly",
      ),
    });
  if (k.sleep === null) missing.push("Sleep");
  else lines.push({ name: "Sleep", value: hours(k.sleep), note: "Last night" });
  if (k.ftp === null) missing.push("FTP");
  else lines.push({ name: "FTP", value: k.ftp + " W", note: "Latest" });
  return { lines, missing };
}
