export const titleLimit = 200;
export const noteLimit = 20000;
export const entryIdLimit = 500;

export const areas = [
  "Inbox",
  "Planner",
  "Learn",
  "Career",
  "Health",
  "Create",
  "Life",
];
export const modes = ["Normal", "Minimum", "Recovery"] as const;
export type Mode = (typeof modes)[number];
export const templates = [
  "Work",
  "No ride",
  "Long ride",
  "Rest",
  "Holiday",
  "Travel",
  "Interview",
  "Sick",
  "Late meetings",
] as const;
export type Template = (typeof templates)[number];
export const states = ["Pending", "Done", "Skipped"] as const;
export type Slot = {
  key: string;
  title: string;
  area: string;
  time: string;
  minutes: number | null;
  enabled: boolean;
};
export type Item = {
  id: string;
  title: string;
  area: string;
  date: string;
  time: string;
  status: (typeof states)[number];
  note: string;
  // Shared schedule details with household partner (logs remain private).
  shared?: boolean;
  kind?: "routine" | "custom" | "block" | "goal";
  timing?: {
    actual?: number;
    focused?: boolean;
    minutes: number;
    normal?: number;
    optional?: boolean;
  };
  // The day it was removed on. Not a state: a removed entry keeps the one it
  // had, and gets it back when it is restored. Until permanent deletion its
  // ID stays taken, so that a template does not plan it again.
  removed?: string;
};
export type Data = {
  items: Item[];
  modes: Record<string, Mode>;
  templates?: Partial<Record<Template, Slot[]>>;
};
export type Mutation = { rev: number; data: Data };
const date = (v: string) =>
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  !isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const time = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const minutes = (n: number) => Number.isInteger(n) && n > 0 && n <= 1440;
const record = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === "object" && !Array.isArray(x);
const text = (v: unknown): v is string =>
  typeof v === "string" && !v.includes("\0");
function validSlot(s: Slot) {
  return (
    !!s &&
    text(s.key) &&
    /^[a-z0-9-]{1,64}$/.test(s.key) &&
    text(s.title) &&
    !!s.title.trim() &&
    areas.includes(s.area) &&
    text(s.time) &&
    time(s.time) &&
    (s.minutes === null ? !["3", "6"].includes(s.key) : minutes(s.minutes)) &&
    typeof s.enabled === "boolean"
  );
}
function validItem(i: Item) {
  return (
    !!i &&
    text(i.id) &&
    !!i.id.trim() &&
    text(i.title) &&
    !!i.title.trim() &&
    areas.includes(i.area) &&
    text(i.date) &&
    (!i.date || date(i.date)) &&
    text(i.time) &&
    (!i.time || time(i.time)) &&
    states.includes(i.status) &&
    text(i.note) &&
    (i.shared === undefined || typeof i.shared === "boolean") &&
    (i.removed === undefined || (text(i.removed) && date(i.removed))) &&
    (i.kind === undefined ||
      ["routine", "custom", "block", "goal"].includes(i.kind)) &&
    (i.kind !== "block" || !!(i.date && i.time && i.timing)) &&
    (i.timing === undefined ||
      (i.timing !== null &&
        minutes(i.timing.minutes) &&
        (i.timing.actual === undefined ||
          i.timing.actual === 0 ||
          minutes(i.timing.actual)) &&
        (i.timing.focused === undefined ||
          typeof i.timing.focused === "boolean") &&
        (i.timing.normal === undefined || minutes(i.timing.normal)) &&
        (i.timing.optional === undefined ||
          typeof i.timing.optional === "boolean")))
  );
}
export const withinLimits = (item: Item) =>
  item.id.length <= entryIdLimit &&
  item.title.length <= titleLimit &&
  item.note.length <= noteLimit;

export function validMutation(
  input: unknown,
  allowLegacy = false,
): input is Mutation {
  if (
    !record(input) ||
    !Number.isSafeInteger(input.rev) ||
    Number(input.rev) < 0 ||
    !record(input.data)
  )
    return false;
  const { items, modes: changes, templates: edits } = input.data;
  return (
    Array.isArray(items) &&
    items.every(validItem) &&
    (allowLegacy || items.every(withinLimits)) &&
    new Set(items.map((i) => i.id)).size === items.length &&
    record(changes) &&
    Object.entries(changes).every(
      ([d, m]) => date(d) && modes.some((mode) => mode === m),
    ) &&
    (edits === undefined ||
      (record(edits) &&
        Object.entries(edits).every(
          ([name, slots]) =>
            templates.some((t) => t === name) &&
            Array.isArray(slots) &&
            slots.length > 0 &&
            slots.length <= 64 &&
            slots.every(validSlot) &&
            (allowLegacy || slots.every((s) => s.title.length <= titleLimit)) &&
            new Set(slots.map((s) => s.key)).size === slots.length,
        )))
  );
}
