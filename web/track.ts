import { instant, type Bodies, type Rec } from "../src/trackTypes.ts";
export * from "../src/trackTypes.ts";

export type Track = {
  records: Rec[];
  busy: boolean;
  error: string;
  save: (changes: Rec[], after?: () => void) => void;
  importJobs: (
    jobs: Bodies["posting"][],
    after: (added: number) => void,
  ) => void;
};

export function children<K extends Rec["kind"]>(
  records: Rec[],
  kind: K,
  parent?: string,
) {
  return records.filter(
    (r) => r.kind === kind && (parent === undefined || r.parent === parent),
  ) as Rec<K>[];
}
export const active = (r: Rec) => !r.archived;

// Latest by date. Entries on the same date keep the order they were added.
export function stageOf(records: Rec[], application: string) {
  return children(records, "stage", application)
    .filter(active)
    .sort((a, b) => a.body.day.localeCompare(b.body.day))
    .at(-1);
}

const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);

// Blank when the topic is not scheduled or the last step is complete.
export function nextRecall(learned: string, logs: Bodies["log"][]) {
  if (!learned) return "";
  const recalls = logs.filter((l) => l.type === "Recall");
  const last = recalls.reduce((d, l) => (l.day > d ? l.day : d), "");
  if (last) {
    const latest = new Map(
      recalls
        .filter((l) => l.day === last)
        .map((l) => [l.direction, l.passed] as const),
    );
    if ([...latest.values()].includes(false)) return shift(last, 1);
  }
  return (
    [1, 3, 7, 14, 30].map((n) => shift(learned, n)).find((d) => d > last) ?? ""
  );
}

export const starts = (r: Rec<"round">) =>
  instant(r.body.day, r.body.time, r.body.zone, r.body.fold);

export function calendar(round: Rec<"round">, company: string) {
  const b = round.body;
  const stamp = (at: number) =>
    new Date(at).toISOString().replace(/[-:]|\.\d+/g, "");
  const escape = (s: string) =>
    s.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
  const start = starts(round);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Deeksha//Career//EN",
    "BEGIN:VEVENT",
    "UID:" + round.id + "@deeksha",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "DTEND:" + stamp(start + b.minutes * 60000),
    "SUMMARY:" + escape(b.title + " · " + company),
    "LOCATION:" + escape(b.link),
    "DESCRIPTION:" +
      escape(
        [b.interviewer && "With " + b.interviewer, b.prep]
          .filter(Boolean)
          .join("\n"),
      ),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
// Calendar files limit each line to 75 bytes, without splitting a character.
function fold(line: string) {
  let out = "",
    size = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (size + bytes > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}
