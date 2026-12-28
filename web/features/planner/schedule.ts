import type {
  Item,
  Mode,
  Slot,
  Template,
} from "../../../src/contracts/plan.ts";
import { day } from "../../shared/dates.ts";

// Keep the original workday slot keys even when a row is disabled or reordered.
// Key 2 is reserved for legacy office blocks. New office blocks are manual.
export function defaults(template: Template): Slot[] {
  const ride = ["Work", "Long ride", "Interview", "Late meetings"].includes(
    template,
  );
  const gym = ["Work", "No ride", "Interview", "Late meetings"].includes(
    template,
  );
  const rows: Slot[] = [];
  function slot(
    key: string,
    time: string,
    title: string,
    area: string,
    minutes: number | null,
    enabled = true,
  ) {
    rows.push({ key, time, title, area, minutes, enabled });
  }
  slot(
    "0",
    "05:30",
    template === "Long ride" ? "Long ride" : "Cycling",
    "Health",
    template === "Long ride" ? 150 : 60,
    ride,
  );
  slot("1", "09:00", "Gym with wife", "Health", 90, gym);
  if (template === "Interview")
    slot("interview", "15:00", "Interview preparation", "Career", 45);
  if (template === "Travel") slot("travel", "09:00", "Travel", "Life", 60);
  if (template === "Holiday")
    slot("holiday", "10:00", "Personal time", "Life", 60);
  slot(
    "3",
    template === "Late meetings" ? "16:00" : "17:30",
    "Study",
    "Learn",
    90,
    template !== "Sick",
  );
  slot("4", "19:00", "Family time", "Life", 60);
  slot("5", "20:30", "Rehab as prescribed", "Health", null);
  slot("6", "21:00", "Revision", "Learn", 15, template !== "Sick");
  slot("7", "21:30", "Sleep", "Life", null);
  return rows;
}

// Study and revision say how long they are today.
export const plainTitle = (title: string) =>
  title.replace(/ · (?:optional|\d+ min)$/, "").trim();

const occurrenceKey = (date: string, key: string) => date + "-" + key;

export function routine(
  date: string,
  mode: Mode,
  existing: Item[] = [],
  slots = defaults("Work"),
): Item[] {
  const seen = new Set(existing.map((i) => i.id));
  const added: Item[] = [];
  for (const slot of slots) {
    const id = occurrenceKey(date, slot.key);
    if (!slot.enabled || seen.has(id)) continue;
    seen.add(id);
    added.push(
      adjust(
        {
          id,
          date,
          area: slot.area,
          title: slot.title,
          time: slot.time,
          status: "Pending",
          note: "",
          kind: "routine",
          timing: slot.minutes ? { minutes: slot.minutes } : undefined,
        },
        mode,
      ),
    );
  }
  return added.length ? [...existing, ...added] : existing;
}

export function adjust(item: Item, mode: Mode): Item {
  if (item.kind !== "routine" || item.status !== "Pending") return item;
  if (!item.id.startsWith(item.date + "-")) return item;
  const key = item.id.slice(item.date.length + 1);
  if (key !== "3" && key !== "6") return item;
  const study = key === "3";
  const normal =
    item.timing?.normal ?? item.timing?.minutes ?? (study ? 90 : 15);
  const minutes = mode === "Minimum" ? (study ? 20 : 5) : normal;
  const optional = mode === "Recovery";
  const title = plainTitle(item.title);
  return {
    ...item,
    title: title + " · " + (optional ? "optional" : minutes + " min"),
    timing: { ...item.timing, normal, minutes, optional },
  };
}

export function endTime(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const end = h * 60 + m + minutes;
  return (
    String(Math.floor(end / 60) % 24).padStart(2, "0") +
    ":" +
    String(end % 60).padStart(2, "0")
  );
}

// Still to do, and not on today.
export const offToday = (i: Item) => i.status === "Pending" && i.date !== day();
// Only the day changes. A routine block becomes an exception, as when it is
// moved by hand, and what was in the Inbox is sorted now.
export const onToday = (i: Item): Item => ({
  ...i,
  date: day(),
  ...(i.kind === "routine" && { kind: "custom" }),
  ...(i.area === "Inbox" && { area: "Planner" }),
});
