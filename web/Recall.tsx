import { useState } from "react";
import { day } from "./plan";
import { startPractice } from "./features/learn/practice";
import {
  active,
  children,
  directions,
  nextRecall,
  type Bodies,
  type Rec,
} from "./track";

export const logsOf = (records: Rec[], topic: string) =>
  children(records, "log", topic);
export const dueOf = (records: Rec[], topic: Rec<"topic">) =>
  nextRecall(
    topic.body.learned,
    logsOf(records, topic.id)
      .filter(active)
      .map((l) => l.body),
  );
export const newLog = (
  topic: string,
  patch: Partial<Bodies["log"]>,
): Rec<"log"> => ({
  kind: "log",
  id: crypto.randomUUID(),
  parent: topic,
  archived: false,
  body: {
    type: "Attempt",
    day: day(),
    passed: true,
    independent: true,
    direction: "",
    minutes: null,
    note: "",
    ...(patch.type === "Recall" && (!patch.day || patch.day === day())
      ? { time: new Date(Date.now() + 19800000).toISOString().slice(11, 16) }
      : {}),
    ...patch,
  },
});
export function practiceChanges(
  topic: Rec<"topic">,
  patch: Partial<Bodies["log"]>,
) {
  const log = newLog(topic.id, patch);
  return [...startPractice(topic, log.body.day), log];
}

export const dueTopics = (records: Rec[]) =>
  children(records, "topic").filter((t) => {
    const due = active(t) && dueOf(records, t);
    return due && due <= day();
  });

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
              onClick={() => log({ type: "Recall", passed: true, direction })}
            >
              Got it
            </button>
            <button
              disabled={busy}
              onClick={() => log({ type: "Recall", passed: false, direction })}
            >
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
