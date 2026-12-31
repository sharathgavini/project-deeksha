import type { Rec } from "../../../src/contracts/records.ts";

// Formats one logged exercise row for the copy-pasteable workout summary.
export function summaryLine(
  title: string,
  entry: Rec<"progress">["body"] | undefined,
): string | null {
  if (!entry) return null;
  const sets = entry.sets ?? [];
  if (!sets.length) return entry.state === "Done" ? title : null;
  const n = sets.length;
  const first = sets[0];
  const sameReps =
    first.reps !== null && sets.every((s) => s.reps === first.reps);
  const sameHold =
    first.seconds !== null && sets.every((s) => s.seconds === first.seconds);
  const sameLoad =
    first.load !== null &&
    sets.every((s) => s.load === first.load && s.unit === first.unit);
  const head = sameReps
    ? `${n}x${first.reps} `
    : sameHold
      ? `${n}x${first.seconds}s `
      : sets.some((s) => s.reps !== null)
        ? `${sets.map((s) => s.reps ?? "-").join("/")} `
        : sets.some((s) => s.seconds !== null)
          ? `${sets.map((s) => (s.seconds !== null ? s.seconds + "s" : "-")).join("/")} `
          : `${n} sets `;
  const tail =
    sameLoad && first.load !== null && first.load > 0
      ? ` ${first.load} ${first.unit || "kg"}`
      : "";
  return `${head}${title}${tail}`.trim();
}
