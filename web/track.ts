import {
  instant,
  instants,
  settled,
  type Bodies,
  type Category,
  type Demo,
  type Media,
  type Rec,
} from "../src/trackTypes.ts";
import type { Item } from "../src/planTypes.ts";
import type { Home, Shared, SharedBodies } from "../src/homeTypes.ts";
export * from "../src/trackTypes.ts";

export type Track = {
  records: Rec[];
  // Uploaded demonstrations by name and type. The files load when shown.
  media: Media[];
  upload: (file: File) => Promise<Media>;
  busy: boolean;
  error: string;
  save: (changes: Rec[], after?: () => void) => void;
  // The household, or null when the account is not in one.
  home: Home | null;
  // A form passes what it was opened with, since a refresh can land under it.
  // On a conflict that moves on to the latest version, for saving again.
  share: (
    changes: Shared[],
    after?: () => void,
    opened?: { current: Shared[] },
  ) => void;
  tick: (id: string, body: SharedBodies["tick"]) => void;
  // Starts, joins or leaves one. An invitation hands back its code.
  household: (
    action: "start" | "invite" | "join" | "leave",
    code?: string,
    after?: (code: string) => void,
  ) => void;
  // Takes in what the other person changed.
  refresh: () => void;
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
// Rounds with a time to check have no exact moment, so sort by the saved clock.
export const roundOrder = (r: Rec<"round">) =>
  settled(r.body)
    ? starts(r)
    : Date.parse(r.body.day + "T" + r.body.time + ":00Z");
export const timeIssue = ({ body: b }: Rec<"round">) =>
  settled(b)
    ? ""
    : `${b.time} ${instants(b.day, b.time, b.zone).length === 2 ? "happens twice" : "does not exist"} in ${b.zone} that day. Edit the round to check the time.`;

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

export function planFrom(
  routine: Rec<"routine">,
  records: Rec[],
  entry: Pick<Item, "id" | "date">,
): Rec<"plan"> {
  const library = new Map(
    children(records, "library").map((r) => [r.id, r.body]),
  );
  return {
    kind: "plan",
    id: crypto.randomUUID(),
    parent: routine.id,
    archived: false,
    body: {
      entry: entry.id,
      day: entry.date,
      title: routine.body.title,
      objective: routine.body.objective,
      steps: routine.body.steps.map((step, i) => {
        const source = library.get(step.item)!;
        return {
          key: String(i + 1),
          item: step.item,
          title: source.title,
          amount: step.amount || source.amount,
          minutes: step.minutes ?? source.minutes,
          instructions: source.instructions,
          link: source.link,
          // The plan keeps this one, whatever the exercise uses later.
          demo: (source.category && source.demo) || "",
          category: source.category ?? "",
          ...(source.equipment && { equipment: source.equipment }),
        };
      }),
    },
  };
}

type StepRow = {
  title: string;
  // The library item this step already used, with its name when loaded.
  source?: { id: string; title: string };
  amount: string;
  minutes: number | null;
  // Answers given in the form, saved with the library item.
  category?: Category | "";
  demo?: Demo;
};
// A step keeps its library item unless its name was changed. A new name means
// the active item called that.
const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
export const itemOf = (
  { title, source }: Pick<StepRow, "title" | "source">,
  library: Rec<"library">[],
) =>
  source && same(source.title, title)
    ? library.find((l) => l.id === source.id)
    : library.find((l) => active(l) && same(l.body.title, title));
// Also returns the library items to save with the steps.
export function stepsFrom(rows: StepRow[], records: Rec[]) {
  const library = new Map(children(records, "library").map((r) => [r.id, r]));
  const changed = new Set<string>();
  const steps = rows.map(({ amount, minutes, category, demo, ...row }) => {
    let item = itemOf(row, [...library.values()]);
    if (!item) {
      item = {
        kind: "library",
        id: crypto.randomUUID(),
        parent: null,
        archived: false,
        body: {
          title: row.title.trim(),
          instructions: "",
          link: "",
          amount: "",
          minutes: null,
        },
      };
      changed.add(item.id);
    }
    const answers = {
      ...(category !== undefined && { category }),
      ...(demo !== undefined && { demo }),
    };
    if (
      (category ?? item.body.category) !== item.body.category ||
      (demo ?? item.body.demo) !== item.body.demo
    ) {
      item = { ...item, body: { ...item.body, ...answers } };
      changed.add(item.id);
    }
    library.set(item.id, item);
    return { item: item.id, amount, minutes };
  });
  return { steps, items: [...changed].map((id) => library.get(id)!) };
}

// Short progress text for each block that has a plan.
export function stepProgress(records: Rec[]) {
  const logs = new Map(
    children(records, "progress").map((r) => [r.id, r.body.state]),
  );
  return new Map(
    children(records, "plan")
      .filter(active)
      .map((plan) => {
        const { entry, steps } = plan.body;
        const count = (state: string) =>
          steps.filter((s) => logs.get(plan.id + "-" + s.key) === state).length;
        const partial = count("Partial"),
          skipped = count("Skipped");
        return [
          entry,
          `${count("Done")} of ${steps.length} step${steps.length === 1 ? "" : "s"}` +
            (partial ? `, ${partial} partly done` : "") +
            (skipped ? `, ${skipped} skipped` : ""),
        ];
      }),
  );
}

// Opened only when tapped, so nothing is sent before that.
export const youtube = (title: string) =>
  "https://www.youtube.com/results?search_query=" +
  encodeURIComponent(
    title.trim() + (/exercises?$/i.test(title.trim()) ? "" : " exercise"),
  );

export type Appointment = { round: Rec<"round">; item: Item };
// Scheduled interviews in IST, with or without a linked preparation block. One
// whose time needs checking stays on its saved day.
export function appointments(records: Rec[]): Appointment[] {
  const applications = new Map(
    children(records, "application").map((r) => [r.id, r]),
  );
  const postings = new Map(children(records, "posting").map((r) => [r.id, r]));
  return children(records, "round").flatMap((round) => {
    const application = applications.get(round.parent!);
    const posting = postings.get(application?.parent ?? "");
    if (
      !application ||
      !posting ||
      ![round, application, posting].every(active) ||
      round.body.outcome !== "Scheduled"
    )
      return [];
    const name = round.body.title + " · " + posting.body.company;
    const local =
      settled(round.body) && new Date(starts(round) + 19800000).toISOString();
    return [
      {
        round,
        item: {
          id: "round-" + round.id,
          title: local ? name : "Check time: " + name,
          area: "Career",
          date: local ? local.slice(0, 10) : round.body.day,
          time: local ? local.slice(11, 16) : "",
          status: "Pending",
          note: "",
          timing: { minutes: round.body.minutes },
        },
      },
    ];
  });
}
