import type { Measure } from "../../../src/contracts/progress.ts";
import type { Insight } from "./figureInsights.ts";
import { title } from "./progressText.ts";
import "./trend.css";

const signs: Record<Insight["kind"], string> = {
  best: "★",
  run: "↗",
  pace: "◎",
  usual: "≈",
  kept: "✓",
};

/** Sentences about one measure, or about several with a way to each. */
export function Insights({
  list,
  open,
}: {
  list: (Insight & { measure?: Measure })[];
  open?: (measure: Measure) => void;
}) {
  if (!list.length) return null;
  return (
    <ul className="insights">
      {list.map(({ kind, text, measure }) => {
        const body = (
          <>
            <i aria-hidden="true">
              {kind === "run" && text.includes(" down,") ? "↘" : signs[kind]}
            </i>
            <span>
              {measure && <small>{title(measure)}</small>}
              {text}
            </span>
          </>
        );
        return (
          <li key={kind + (measure ?? "")} data-kind={kind}>
            {measure && open ? (
              <button onClick={() => open(measure)}>{body}</button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}
