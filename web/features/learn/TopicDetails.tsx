import { directions } from "../../../src/contracts/learn.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { topicRequest, useHistory } from "../../shared/history.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import {
  Long,
  Notes,
  Pick,
  RecordForm,
  Removed,
  Text,
  numberOrNull,
} from "../../ui/RecordForm.tsx";
import { Recall } from "./Recall.tsx";
import { TopicForm } from "./TopicForm.tsx";
import { dueOf, logsOf, practiceChanges } from "./schedule.ts";

export type Mode = "details" | "edit" | "attempt" | "recall" | Rec<"log">;
export const dueText = (due: string) =>
  !due
    ? "Not scheduled"
    : due < day()
      ? "Overdue since " + shortDate(due)
      : due === day()
        ? "Today"
        : shortDate(due);

export function TopicDetails({
  topic,
  mode,
  go,
  plan,
  ...track
}: Track & {
  topic: Rec<"topic">;
  mode: Mode;
  go: (mode: Mode) => void;
  // Plans a session for it.
  plan: () => void;
}) {
  const { records, busy, error, save } = track;
  const b = topic.body;
  // Every log of it, which can go back years.
  const history = useHistory(topicRequest(topic.id));
  const logs = logsOf(records, topic.id);
  const origin = children(records, "round").find((r) => r.id === topic.parent);
  const back = () => go("details");
  function log(patch: Partial<Bodies["log"]>) {
    save(practiceChanges(topic, patch), back);
  }
  if (mode === "edit")
    return <TopicForm {...track} topic={topic} done={back} cancel={back} />;
  if (mode === "recall")
    return (
      <Recall topic={topic} busy={busy} error={error} log={log} cancel={back} />
    );
  if (mode === "attempt" || typeof mode === "object") {
    const entry = typeof mode === "object" ? mode : undefined;
    const previous = entry?.body;
    const recall = previous?.type === "Recall";
    const results = recall ? ["Recalled", "Missed"] : ["Solved", "Not solved"];
    const help = ["On my own", "With help"];
    return (
      <RecordForm
        title={previous ? "Edit " + previous.type.toLowerCase() : "Log attempt"}
        busy={busy}
        error={error}
        cancel={back}
        submit={(v) => {
          const patch = {
            day: v("day"),
            passed: v("result") === results[0],
            minutes: numberOrNull(v("minutes")),
            note: v("note"),
            ...(recall
              ? {
                  direction:
                    directions.find((d) => d === v("direction")) ??
                    previous.direction,
                }
              : { independent: v("help") === help[0] }),
          };
          if (entry)
            save([{ ...entry, body: { ...entry.body, ...patch } }], back);
          else log(patch);
        }}
      >
        <Text
          label="Date"
          name="day"
          type="date"
          value={previous?.day ?? day()}
          required
        />
        <Text
          label="Minutes spent"
          name="minutes"
          type="number"
          min="1"
          max="1440"
          value={previous?.minutes}
        />
        <Pick
          label="Result"
          name="result"
          options={results}
          value={results[previous?.passed === false ? 1 : 0]}
        />
        {recall ? (
          <Pick
            label="Direction"
            name="direction"
            options={
              previous.direction ? directions : ["Unspecified", ...directions]
            }
            value={previous.direction || "Unspecified"}
          />
        ) : (
          <Pick
            label="Help"
            name="help"
            options={help}
            value={help[previous?.independent === false ? 1 : 0]}
          />
        )}
        <Long label="Note" name="note" value={previous?.note} />
      </RecordForm>
    );
  }
  const describe = (l: Bodies["log"]) =>
    l.type === "Recall"
      ? (l.passed ? "Recalled" : "Missed") +
        (l.direction ? " · " + l.direction : "")
      : (l.passed ? "Solved" : "Not solved") +
        (l.independent ? " on my own" : " with help") +
        (l.minutes ? " · " + l.minutes + " min" : "");
  const spent = logs
    .filter(active)
    .reduce((sum, l) => sum + (l.body.minutes ?? 0), 0);
  return (
    <>
      <div className="actions">
        <button className="primary" onClick={() => go("recall")}>
          Start recall
        </button>
        <button onClick={() => go("attempt")}>Log attempt</button>
        {!topic.archived && <button onClick={plan}>Plan a session</button>}
        <button onClick={() => go("edit")}>Edit topic</button>
      </div>
      {b.answer !== undefined && (
        <>
          <Notes
            items={[
              ["Interview question", b.cue],
              ["Practical exercise", b.exercise ?? ""],
            ]}
          />
          <details>
            <summary>Model answer</summary>
            <p className="note">{b.answer}</p>
          </details>
          {!b.learned && (
            <p>
              Your first logged attempt or recall starts reviews on days 1, 3,
              7, 14 and 30. After that, each successful recall schedules another
              in 30 days.
            </p>
          )}
        </>
      )}
      <Loaded {...history}>
        <dl>
          <div>
            <dt>Next recall</dt>
            <dd>{dueText(dueOf(records, topic))}</dd>
          </div>
          <div>
            <dt>Confidence</dt>
            <dd>{b.confidence ? b.confidence + " of 5" : "Not rated"}</dd>
          </div>
          <div>
            <dt>Minutes</dt>
            <dd>
              {spent ? spent + " logged" : "None logged"}
              {b.minutes && " · " + b.minutes + " planned"}
            </dd>
          </div>
          <div>
            <dt>Goodnotes</dt>
            <dd>{b.notebook || "Not given"}</dd>
          </div>
        </dl>
        {b.link && (
          <p>
            <a href={b.link} target="_blank" rel="noreferrer">
              Open problem
            </a>
          </p>
        )}
        <Notes
          items={[
            ["Mistakes", b.mistakes],
            ["From interview", origin ? origin.body.title : ""],
          ]}
        />
        <h3>History</h3>
        {!logs.some(active) && <p>No attempts or recalls yet.</p>}
        {logs
          .filter(active)
          .sort((x, y) => y.body.day.localeCompare(x.body.day))
          .map((l) => (
            <div className="round" key={l.id}>
              <time dateTime={l.body.day}>{shortDate(l.body.day)}</time>
              <b>{describe(l.body)}</b>
              {l.body.note && <p>{l.body.note}</p>}
              <button disabled={busy} onClick={() => go(l)}>
                Edit {l.body.type.toLowerCase()}
              </button>
              <button
                disabled={busy}
                aria-label={"Archive entry: " + describe(l.body)}
                onClick={() => save([{ ...l, archived: true }])}
              >
                Archive entry
              </button>
            </div>
          ))}
        <Removed
          items={logs}
          busy={busy}
          label={(r) => describe((r as Rec<"log">).body)}
          restore={(r) => save([r])}
        />
      </Loaded>
      {error && <p role="alert">{error}</p>}
      <button
        disabled={busy}
        onClick={() => save([{ ...topic, archived: !topic.archived }])}
      >
        {topic.archived ? "Restore topic" : "Archive topic"}
      </button>
    </>
  );
}
