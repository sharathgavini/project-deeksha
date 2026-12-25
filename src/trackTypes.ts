// Learn and Career records shared by the server, the import preview and the UI.
export const stages = [
  "Shortlisted",
  "Referral",
  "Applied",
  "Screening",
  "Assessment",
  "Interviewing",
  "Offer",
  "Accepted",
  "Rejected",
  "Withdrawn",
  "Hold",
] as const;
export const channels = ["Direct", "Referral", "Recruiter", "Other"] as const;
export const outcomes = ["Scheduled", "Passed", "Failed", "Cancelled"] as const;
// Which of two moments a repeated clock time means.
export const folds = ["First", "Second"] as const;
export type Fold = (typeof folds)[number];
export const directions = ["Cue to term", "Term to cue"] as const;

// Null means not given. It is never treated as zero.
export type Offer = {
  currency: string;
  base: number | null;
  bonus: number | null;
  equity: number | null;
  joining: number | null;
  benefits: string;
};
export type Bodies = {
  posting: {
    role: string;
    company: string;
    city: string;
    work: string;
    pay: string;
    source: string;
    provider: string;
    externalId: string;
    url: string;
    canonical: string;
    description: string;
    gaps: string;
    notes: string;
  };
  application: {
    channel: (typeof channels)[number];
    cv: string;
    referral: string;
    contact: string;
    step: string;
    followUp: string;
    offer: Offer | null;
  };
  stage: { stage: (typeof stages)[number]; day: string; note: string };
  round: {
    title: string;
    day: string;
    time: string;
    zone: string;
    fold?: Fold;
    minutes: number;
    link: string;
    interviewer: string;
    prep: string;
    outcome: (typeof outcomes)[number];
    questions: string;
    feedback: string;
    mistakes: string;
  };
  topic: {
    subject: string;
    title: string;
    cue: string;
    learned: string;
    minutes: number | null;
    confidence: number | null;
    notebook: string;
    link: string;
    mistakes: string;
  };
  log: {
    type: "Attempt" | "Recall";
    day: string;
    passed: boolean;
    independent: boolean;
    direction: (typeof directions)[number] | "";
    minutes: number | null;
    note: string;
  };
};
export type Kind = keyof Bodies;
export type Rec<K extends Kind = Kind> = {
  [P in K]: {
    kind: P;
    id: string;
    parent: string | null;
    archived: boolean;
    body: Bodies[P];
  };
}[K];
export type Change = Rec;

type Check = (v: any) => boolean;
const text =
  (max: number): Check =>
  (v) =>
    typeof v === "string" && v.length <= max && !v.includes("\0");
const named: Check = (v) => text(200)(v) && !!v.trim();
const line = text(200);
const long = text(20000);
const oneOf =
  (list: readonly unknown[]): Check =>
  (v) =>
    list.includes(v);
const day: Check = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  !isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const orBlank =
  (check: Check): Check =>
  (v) =>
    v === "" || check(v);
const orNull =
  (check: Check): Check =>
  (v) =>
    v === null || check(v);
const minutes: Check = (v) => Number.isInteger(v) && v > 0 && v <= 1440;
const amount: Check = (v) => Number.isFinite(v) && v >= 0 && v <= 1e12;
const web: Check = (v) =>
  text(2000)(v) &&
  URL.canParse(v) &&
  ["http:", "https:"].includes(new URL(v).protocol);
const zone: Check = (v) => {
  try {
    return named(v) && !!new Intl.DateTimeFormat("en", { timeZone: v });
  } catch {
    return false;
  }
};
function offset(at: number, zone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, Number(p.value)]),
  );
  return (
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    ) - at
  );
}
// Every moment a wall clock shows this time, earliest first. Usually one, but
// none when a daylight saving change skips it and two when the hour repeats.
export function instants(day: string, time: string, zone: string) {
  const wall = Date.parse(day + "T" + time + ":00Z");
  const offsets = [-86400000, 86400000].map((ms) => offset(wall + ms, zone));
  return [...new Set(offsets)]
    .map((ms) => wall - ms)
    .filter((at) => at + offset(at, zone) === wall)
    .sort((a, b) => a - b);
}
export function instant(day: string, time: string, zone: string, fold?: Fold) {
  const [first, second] = instants(day, time, zone);
  return fold === "Second" ? second : first;
}
const plain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    plain(v) &&
    Object.keys(v).length === Object.keys(fields).length &&
    Object.entries(fields).every(
      ([key, check]) => Object.hasOwn(v, key) && check(v[key]),
    );

const round = shape({
  title: named,
  day,
  time: (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
  zone,
  minutes,
  link: orBlank(web),
  interviewer: line,
  prep: long,
  outcome: oneOf(outcomes),
  questions: long,
  feedback: long,
  mistakes: long,
});
const bodies: Record<Kind, Check> = {
  posting: (v) =>
    shape({
      role: named,
      company: named,
      city: line,
      work: line,
      pay: line,
      source: line,
      provider: line,
      externalId: line,
      url: orBlank(web),
      canonical: text(2100),
      description: long,
      gaps: long,
      notes: long,
    })(v) && v.canonical === canonicalUrl(v.url),
  application: shape({
    channel: oneOf(channels),
    cv: line,
    referral: line,
    contact: line,
    step: line,
    followUp: orBlank(day),
    offer: orNull(
      shape({
        currency: (v) => typeof v === "string" && /^[A-Z]{3}$/.test(v),
        base: orNull(amount),
        bonus: orNull(amount),
        equity: orNull(amount),
        joining: orNull(amount),
        benefits: long,
      }),
    ),
  }),
  stage: shape({ stage: oneOf(stages), day, note: long }),
  round: (c) => {
    if (!plain(c)) return false;
    const { fold, ...v } = c as Bodies["round"];
    if (!round(v)) return false;
    const count = instants(v.day, v.time, v.zone).length;
    return count === 2 ? oneOf(folds)(fold) : count === 1 && fold === undefined;
  },
  topic: shape({
    subject: named,
    title: named,
    cue: long,
    learned: orBlank(day),
    minutes: orNull(minutes),
    confidence: orNull(oneOf([1, 2, 3, 4, 5])),
    notebook: line,
    link: orBlank(web),
    mistakes: long,
  }),
  log: shape({
    type: oneOf(["Attempt", "Recall"]),
    day,
    passed: oneOf([true, false]),
    independent: oneOf([true, false]),
    direction: oneOf([...directions, ""]),
    minutes: orNull(minutes),
    note: long,
  }),
};
export const parents: Record<Kind, Kind | null> = {
  posting: null,
  application: "posting",
  stage: "application",
  round: "application",
  // A topic can point back to the interview round it came from.
  topic: "round",
  log: "topic",
};

const id: Check = (v) =>
  typeof v === "string" && /^[A-Za-z0-9-]{1,64}$/.test(v);
function validChange(c: unknown): c is Change {
  if (!plain(c) || typeof c.kind !== "string" || !Object.hasOwn(bodies, c.kind))
    return false;
  const kind = c.kind as Kind;
  return (
    id(c.id) &&
    typeof c.archived === "boolean" &&
    (c.parent === null
      ? kind === "posting" || kind === "topic"
      : parents[kind] !== null && id(c.parent)) &&
    bodies[kind](c.body)
  );
}
export function validChanges(input: unknown): input is Change[] {
  return (
    Array.isArray(input) &&
    input.length > 0 &&
    input.length <= 500 &&
    input.every(validChange) &&
    new Set(input.map((c) => c.kind + "/" + c.id)).size === input.length
  );
}

const tracking = /^(utm_.*|gclid|fbclid|trk|trackingid|refid)$/i;
function cleanQuery(search: string) {
  const params = new URLSearchParams(search);
  for (const key of [...params.keys()])
    if (tracking.test(key)) params.delete(key);
  params.sort();
  return params.size ? "?" + params : "";
}
// Used only to compare postings. The original link is what the user opens.
export function canonicalUrl(url: string) {
  if (!web(url)) return "";
  const u = new URL(url);
  const query = cleanQuery(u.search);
  // "#/jobs/1" and "#!/jobs/1" name a page. Other fragments are anchors.
  const route = /^#!?\//.test(u.hash)
    ? u.hash.replace(/\?.*$/, cleanQuery).replace(/\/+(?=\?|$)/, "")
    : "";
  return (
    u.host.replace(/^www\./, "") +
    u.pathname.replace(/\/+$/, "") +
    query +
    route
  );
}

export type JobRow = {
  state: "New" | "Already saved" | "Invalid";
  label: string;
  body: Bodies["posting"];
};
const jobFields = [
  "role",
  "company",
  "city",
  "work",
  "pay",
  "source",
  "provider",
  "externalId",
  "url",
  "description",
  "gaps",
  "notes",
] as const;
export function sameJob(a: Bodies["posting"], b: Bodies["posting"]) {
  return (
    (!!a.externalId &&
      a.externalId === b.externalId &&
      a.provider === b.provider) ||
    (!!a.canonical && a.canonical === b.canonical)
  );
}
// Accepts { version: 1, jobs: [...] } or a plain list of jobs.
export function previewJobs(input: unknown, records: Rec[]): JobRow[] {
  const jobs = Array.isArray(input)
    ? input
    : plain(input) && input.version === 1
      ? input.jobs
      : undefined;
  if (!Array.isArray(jobs) || !jobs.length || jobs.length > 500)
    throw Error("Expected version 1 with a list of 1 to 500 jobs.");
  const known = records
    .filter((r) => r.kind === "posting")
    .map((r) => (r as Rec<"posting">).body);
  return jobs.map((job: unknown, i) => {
    const source = plain(job) ? job : {};
    const body = Object.fromEntries(
      jobFields.map((key) => {
        const value = source[key] ?? "";
        return [key, typeof value === "string" ? value.trim() : value];
      }),
    ) as Bodies["posting"];
    if (typeof body.provider === "string")
      body.provider = body.provider.toLowerCase();
    body.canonical = canonicalUrl(body.url);
    const label =
      [body.role, body.company]
        .filter((v) => typeof v === "string" && v)
        .join(" at ") || "Job " + (i + 1);
    if (
      !bodies.posting(body) ||
      !(body.canonical || (body.provider && body.externalId))
    )
      return { state: "Invalid", label, body };
    if (known.some((k) => sameJob(k, body)))
      return { state: "Already saved", label, body };
    known.push(body);
    return { state: "New", label, body };
  });
}
