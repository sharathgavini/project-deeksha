import type { Measure } from "../../../src/contracts/progress.ts";
import { incomplete, metrics, type Report } from "./progressMetrics.ts";

export const title = (k: Measure) => metrics[k].name;
const signed = (v: number) => (v > 0 ? "+" + v : String(v).replace("-", "−"));
// The change since last week, or a dash when either week is incomplete.
export function delta(r: Report, k: Measure) {
  const a = r.now[k],
    b = r.previous[k];
  if (
    a.value === null ||
    b.value === null ||
    incomplete(k, a) ||
    incomplete(k, b)
  )
    return "—";
  const by = Number((a.value - b.value).toFixed(1));
  return by === 0
    ? "Same"
    : signed(by) +
        (metrics[k].unit === "%"
          ? " pts"
          : metrics[k].unit
            ? " " + metrics[k].unit
            : "");
}
