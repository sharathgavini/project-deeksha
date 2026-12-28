// Jobs, applications and interviews.
import {
  type Check,
  named,
  web,
  shape,
  day,
  clock,
  minutes,
  orBlank,
  line,
  long,
  oneOf,
  type Checks,
  text,
  orNull,
  plain,
  entry,
} from "./checks.ts";
import { instants, folds, type Fold } from "./zones.ts";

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
export const outcomes = [
  "Scheduled",
  "Awaiting result",
  "Passed",
  "Failed",
  "Cancelled",
] as const;
const amount: Check = (v) => Number.isFinite(v) && v >= 0 && v <= 1e12;
const zone: Check = (v) => {
  try {
    return named(v) && !!new Intl.DateTimeFormat("en", { timeZone: v });
  } catch {
    return false;
  }
};
// Null means not given. It is never treated as zero.
export type Offer = {
  currency: string;
  base: number | null;
  bonus: number | null;
  equity: number | null;
  joining: number | null;
  benefits: string;
};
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
// Rounds saved before clock changes were checked can name a skipped time, or a
// repeated one without saying which.
export function settled(
  b: Pick<CareerBodies["round"], "day" | "time" | "zone" | "fold">,
) {
  const count = instants(b.day, b.time, b.zone).length;
  return count === 2
    ? folds.some((f) => f === b.fold)
    : count === 1 && b.fold === undefined;
}
export const round = shape<Omit<CareerBodies["round"], "fold">>({
  title: named,
  day,
  time: clock,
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

export type CareerBodies = {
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
  prep: { entry: string };
};
export const careerChecks: Checks<CareerBodies> = {
  posting: (v) =>
    shape<CareerBodies["posting"]>({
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
  application: shape<CareerBodies["application"]>({
    channel: oneOf(channels),
    cv: line,
    referral: line,
    contact: line,
    step: line,
    followUp: orBlank(day),
    offer: orNull(
      shape<Offer>({
        currency: (v) => typeof v === "string" && /^[A-Z]{3}$/.test(v),
        base: orNull(amount),
        bonus: orNull(amount),
        equity: orNull(amount),
        joining: orNull(amount),
        benefits: long,
      }),
    ),
  }),
  stage: shape<CareerBodies["stage"]>({
    stage: oneOf(stages),
    day,
    note: long,
  }),
  round: (c) => {
    if (!plain(c)) return false;
    const { fold, ...v } = c as CareerBodies["round"];
    return round(v) && settled({ ...v, fold });
  },
  prep: shape<CareerBodies["prep"]>({ entry }),
};
