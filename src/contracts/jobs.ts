// Reading a list of jobs from a file, before anything is saved.
import { canonicalUrl } from "./career.ts";
import { plain } from "./checks.ts";
import type { Bodies, Rec } from "./records.ts";
import { careerChecks } from "./career.ts";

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
function sameJob(a: Bodies["posting"], b: Bodies["posting"]) {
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
      !careerChecks.posting(body) ||
      !(body.canonical || (body.provider && body.externalId))
    )
      return { state: "Invalid", label, body };
    if (known.some((k) => sameJob(k, body)))
      return { state: "Already saved", label, body };
    known.push(body);
    return { state: "New", label, body };
  });
}
