import { type Checks, plain, day, upTo, shape, id } from "./checks.ts";
import { measures, type Measure } from "./progress.ts";
export type ReportingBodies = {
  weeklyTarget: {
    day: string;
    targets: Partial<Record<Measure, number>>;
    exercise: string;
  };
};
export const maxTarget = (m: Measure) =>
  ["learning", "life", "rehab", "protein"].includes(m)
    ? 100
    : m === "sleep"
      ? 1440
      : 100000;
export const reportingChecks: Checks<ReportingBodies> = {
  weeklyTarget: (v) =>
    shape<ReportingBodies["weeklyTarget"]>({
      day: (d) => day(d) && new Date(d).getUTCDay() === 1,
      targets: (t) =>
        plain(t) &&
        Object.entries(t).every(
          ([m, n]) =>
            measures.includes(m as Measure) &&
            upTo(maxTarget(m as Measure))(n) &&
            (m !== "career" || Number.isInteger(n)),
        ),
      exercise: (x) => x === "" || id(x),
    })(v) &&
    (v.targets.strength === undefined || !!v.exercise),
};
export type RestorePage = {
  portable?: boolean;
  recovery?: unknown[];
  items: unknown[];
  modes: Record<string, unknown>;
  templates: Record<string, unknown>;
  records: unknown[];
};
export type RestoreRequest = { page: RestorePage; rev: number; apply: boolean };
export type RestoreResult = { rev: number; added: number; skipped: number };
export type Restore = (body: RestoreRequest) => Promise<RestoreResult>;
