import { useState } from "react";
import { day } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Icon } from "./ui/Shell";
import {
  Long,
  Notes,
  Pick,
  RecordForm,
  Removed,
  Text,
  numberOrNull,
  shortDate,
} from "./ui/Records";
import { TopicForm } from "./TopicForm";
import {
  active,
  children,
  directions,
  nextRecall,
  type Bodies,
  type Rec,
  type Track,
} from "./track";
import "./career.css";

type Mode = "details" | "edit" | "attempt" | "recall";
const logsOf = (records: Rec[], topic: string) =>
  children(records, "log", topic);
const dueOf = (records: Rec[], topic: Rec<"topic">) =>
  nextRecall(
    topic.body.learned,
    logsOf(records, topic.id)
      .filter(active)
      .map((l) => l.body),
  );
const dueText = (due: string) =>
  !due
    ? "Not scheduled"
    : due < day()
      ? "Overdue since " + shortDate(due)
      : due === day()
        ? "Today"
        : shortDate(due);

function Recall({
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

function TopicDetails({
  topic,
  mode,
  go,
  ...track
}: Track & { topic: Rec<"topic">; mode: Mode; go: (mode: Mode) => void }) {
  const { records, busy, error, save } = track;
  const b = topic.body;
  const logs = logsOf(records, topic.id);
  const origin = children(records, "round").find((r) => r.id === topic.parent);
  const back = () => go("details");
  function log(patch: Partial<Bodies["log"]>) {
    save(
      [
        {
          kind: "log",
          id: crypto.randomUUID(),
          parent: topic.id,
          archived: false,
          body: {
            type: "Attempt",
            day: day(),
            passed: true,
            independent: true,
            direction: "",
            minutes: null,
            note: "",
            ...patch,
          },
        },
      ],
      back,
    );
  }
  if (mode === "edit")
    return <TopicForm {...track} topic={topic} done={back} cancel={back} />;
  if (mode === "recall")
    return (
      <Recall topic={topic} busy={busy} error={error} log={log} cancel={back} />
    );
  if (mode === "attempt")
    return (
      <RecordForm
        title="Log attempt"
        busy={busy}
        error={error}
        cancel={back}
        submit={(v) =>
          log({
            day: v("day"),
            passed: v("result") === "Solved",
            independent: v("help") === "On my own",
            minutes: numberOrNull(v("minutes")),
            note: v("note"),
          })
        }
      >
        <Text label="Date" name="day" type="date" value={day()} required />
        <Text
          label="Minutes spent"
          name="minutes"
          type="number"
          min="1"
          max="1440"
        />
        <Pick label="Result" name="result" options={["Solved", "Not solved"]} />
        <Pick label="Help" name="help" options={["On my own", "With help"]} />
        <Long label="Note" name="note" />
      </RecordForm>
    );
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
        <button onClick={() => go("edit")}>Edit topic</button>
      </div>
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

export default function Learn(track: Track) {
  const { records } = track;
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [open, setOpen] = useState<{ id: string; mode: Mode }>();
  const [adding, add] = useState(false);
  const topics = children(records, "topic");
  const inUse = topics
    .filter(active)
    .map((topic) => ({ topic, due: dueOf(records, topic) }));
  const due = inUse
    .filter((t) => t.due && t.due <= day())
    .sort((a, b) => a.due.localeCompare(b.due));
  const archive = subject === "Archived topics";
  const term = query.trim().toLowerCase();
  const matches = topics.filter(
    (t) =>
      t.archived === archive &&
      (archive || !subject || t.body.subject === subject) &&
      (t.body.title + " " + t.body.cue + " " + t.body.subject)
        .toLowerCase()
        .includes(term),
  );
  const selected = topics.find((t) => t.id === open?.id);
  const first = due[0]?.topic;
  return (
    <div className="career learn">
      <section className="next" aria-label="Next recall">
        <div className="summary">
          <small>{first ? "Next up" : "Recall"}</small>
          {first ? (
            <>
              <button
                className="nextTitle"
                aria-haspopup="dialog"
                onClick={() => setOpen({ id: first.id, mode: "recall" })}
              >
                {first.body.cue || first.body.title}
              </button>
              <div className="area">{first.body.subject}</div>
            </>
          ) : (
            <h2>
              {topics.length ? "Nothing due today." : "Add your first topic."}
            </h2>
          )}
        </div>
        {first && (
          <div className="when">
            <time>{due.length}</time>
            <div>due today</div>
          </div>
        )}
      </section>
      <div className="bar">
        <h2>
          Topics <span aria-live="polite">{matches.length}</span>
        </h2>
        <div className="filters">
          <label>
            Topic or cue
            <Icon name="Search" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Subject
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              <option value="">All subjects</option>
              {[...new Set(inUse.map((t) => t.topic.body.subject))].map((s) => (
                <option key={s}>{s}</option>
              ))}
              <option>Archived topics</option>
            </select>
          </label>
        </div>
      </div>
      <div className="actions">
        <button aria-haspopup="dialog" onClick={() => add(true)}>
          + New topic
        </button>
      </div>
      {matches.length > 0 && (
        <table aria-label="Topics">
          <thead>
            <tr>
              <th>Topic / Subject</th>
              <th>Confidence</th>
              <th>Practice</th>
              <th>Next recall</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {matches.map((t) => {
              const next = dueOf(records, t);
              const count = logsOf(records, t.id).filter(
                (l) => active(l) && l.body.type === "Attempt",
              ).length;
              return (
                <tr key={t.id}>
                  <td>
                    <button
                      aria-haspopup="dialog"
                      onClick={() => setOpen({ id: t.id, mode: "details" })}
                    >
                      {t.body.title}
                      <small>
                        {t.body.subject}
                        {t.body.notebook && " · " + t.body.notebook}
                      </small>
                    </button>
                  </td>
                  <td>
                    {t.body.confidence
                      ? t.body.confidence + " of 5"
                      : "Not rated"}
                  </td>
                  <td>
                    {count} {count === 1 ? "attempt" : "attempts"}
                  </td>
                  <td>
                    <span
                      className={next && next <= day() ? "soon" : undefined}
                    >
                      {dueText(next)}
                    </span>
                  </td>
                  <td aria-hidden="true">›</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {!matches.length && (
        <p className="empty" role="status">
          {topics.length
            ? "No matching topics"
            : "Topics you add appear here with their next recall date."}
        </p>
      )}
      {open && selected && (
        <Drawer
          // The topic name would give away the answer during recall.
          title={
            open.mode === "recall" && selected.body.cue
              ? "Recall"
              : selected.body.title
          }
          subtitle={
            selected.body.subject + (selected.archived ? " · Archived" : "")
          }
          onClose={() => setOpen(undefined)}
        >
          <TopicDetails
            {...track}
            topic={selected}
            mode={open.mode}
            go={(mode) => setOpen({ id: selected.id, mode })}
          />
        </Drawer>
      )}
      {adding && (
        <Drawer title="New topic" subtitle="Learn" onClose={() => add(false)}>
          <TopicForm
            {...track}
            done={() => add(false)}
            cancel={() => add(false)}
          />
        </Drawer>
      )}
    </div>
  );
}
