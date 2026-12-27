import { useState } from "react";
import { directions } from "../../../src/contracts/learn.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { withIds, type Ids } from "../../shared/newId.ts";

export function Recall({
  topic,
  busy,
  error,
  log,
  cancel,
}: {
  topic: Rec<"topic">;
  busy: boolean;
  error: string;
  log: (body: Partial<Bodies["log"]>) => void;
  cancel: () => void;
}) {
  const [direction, choose] = useState<(typeof directions)[number]>(
    topic.body.cue ? "Cue to term" : "Term to cue",
  );
  const [shown, show] = useState(false);
  const [ids] = useState<Ids>({});
  const answered = (passed: boolean) =>
    withIds(ids, () => log({ type: "Recall", passed, direction }));
  const { title, cue } = topic.body;
  const [question, answer] =
    direction === "Cue to term" ? [cue, title] : [title, cue];
  return (
    <section aria-label="Recall">
      {cue && (
        <div className="switcher" role="group" aria-label="Recall direction">
          {directions.map((d) => (
            <button
              key={d}
              aria-pressed={d === direction}
              onClick={() => {
                choose(d);
                show(false);
              }}
            >
              {d}
            </button>
          ))}
        </div>
      )}
      <h3>{question}</h3>
      <div aria-live="polite">
        {shown && (
          <p className="answer">
            {answer || "No cue saved. Check your notes: "}
            {!answer && topic.body.notebook}
            {topic.body.answer && (
              <>
                <br />
                {topic.body.answer}
              </>
            )}
          </p>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {shown ? (
          <>
            <button
              className="primary"
              disabled={busy}
              onClick={() => answered(true)}
            >
              Got it
            </button>
            <button disabled={busy} onClick={() => answered(false)}>
              Missed, retry tomorrow
            </button>
          </>
        ) : (
          <button autoFocus className="primary" onClick={() => show(true)}>
            Show answer
          </button>
        )}
        <button onClick={cancel}>Cancel</button>
      </div>
    </section>
  );
}
