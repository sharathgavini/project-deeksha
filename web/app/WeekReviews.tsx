import type { AccessRequest, WeekReview } from "../../src/contracts/access.ts";
import { shift, shortDate, weekday } from "../shared/dates.ts";

// Keep proposed fields visible even when a new activity type is added.
// Assistant text is always plain text, including links and instructions.
function Fields({ value }: { value: unknown }) {
  if (Array.isArray(value))
    return (
      <ol>
        {value.map((item, i) => (
          <li key={i}>
            <Fields value={item} />
          </li>
        ))}
      </ol>
    );
  if (value && typeof value === "object")
    return (
      <dl>
        {Object.entries(value).map(([key, v]) => (
          <div key={key}>
            <dt>{key.replace(/([A-Z])/g, " $1")}</dt>
            <dd>
              <Fields value={v} />
            </dd>
          </div>
        ))}
      </dl>
    );
  return (
    <>
      {value == null
        ? "Missing"
        : typeof value === "boolean"
          ? value
            ? "Yes"
            : "No"
          : String(value)}
    </>
  );
}
function WeekBlocks({ blocks }: { blocks: WeekReview["blocks"] }) {
  const days = [...new Set(blocks.map((b) => b.day))].sort();
  return (
    <>
      {days.map((date) => (
        <div key={date} className="proposal-day">
          <h4>
            {weekday(date)} · {shortDate(date)}
          </h4>
          {blocks
            .filter((b) => b.day === date)
            .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""))
            .map(
              (
                {
                  day,
                  title,
                  area,
                  time,
                  minutes,
                  note,
                  previousMode,
                  mode,
                  ...extra
                },
                index,
              ) => (
                <div className="proposal-block" key={day + index}>
                  <small>
                    {[time, area, minutes && minutes + " min"]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  <strong>{title}</strong>
                  {typeof mode === "string" && (
                    <p>
                      Day mode ·{" "}
                      {typeof previousMode === "string"
                        ? previousMode + " → "
                        : ""}
                      {mode}
                    </p>
                  )}
                  {note && <p>{note}</p>}
                  {Object.keys(extra).length > 0 && <Fields value={extra} />}
                </div>
              ),
            )}
        </div>
      ))}
    </>
  );
}

export function WeekReviews({
  weeks,
  busy,
  send,
}: {
  weeks: WeekReview[];
  busy: boolean;
  send: (change: AccessRequest) => void;
}) {
  return (
    <section aria-label="Weekly plans">
      {weeks.map((w) => {
        const approved = w.status === "approved",
          undo = w.status === "undo",
          blocked = w.stale || w.conflicts.length > 0;
        const details = (
          <>
            <WeekBlocks blocks={w.blocks} />
            {w.groceries.length > 0 && (
              <>
                <h4>Groceries</h4>
                <ul>
                  {w.groceries.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </>
            )}
          </>
        );
        return (
          <article className="proposal" key={w.id}>
            <h3>
              {shortDate(w.start)} – {shortDate(shift(w.start, 6))}
            </h3>
            <small>
              {approved
                ? "Applied"
                : undo
                  ? "Proposed removal"
                  : "Proposed additions"}{" "}
              · {w.blocks.length} {w.blocks.length === 1 ? "block" : "blocks"}
            </small>
            <p>{w.summary}</p>
            {w.stale && (
              <p>
                {approved
                  ? "Changes since approval prevent undo."
                  : "Outdated. Ask for a new proposal."}
              </p>
            )}
            {w.conflicts.length > 0 && (
              <div role="alert">
                <strong>Resolve before approval</strong>
                <ul>
                  {w.conflicts.map((text, i) => (
                    <li key={i}>{text}</li>
                  ))}
                </ul>
              </div>
            )}
            {approved ? (
              <details>
                <summary>View approved week</summary>
                {details}
              </details>
            ) : (
              details
            )}
            {!blocked && (
              <p>
                {approved
                  ? "Undo removes these additions. It is available until your next account change."
                  : undo
                    ? "This removes all the additions listed above."
                    : "Apply all additions together. Existing commitments stay in place."}
              </p>
            )}
            <div className="actions">
              <button
                className="primary"
                disabled={busy || blocked}
                onClick={() =>
                  send({
                    action: approved
                      ? "undoWeek"
                      : undo
                        ? "approveUndo"
                        : "approveWeek",
                    id: w.id,
                  })
                }
              >
                {approved
                  ? "Undo week"
                  : undo
                    ? "Approve removal"
                    : "Approve week"}
              </button>
              {!approved && (
                <button
                  disabled={busy}
                  onClick={() => send({ action: "rejectWeek", id: w.id })}
                >
                  Reject proposal
                </button>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
