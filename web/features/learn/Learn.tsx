import { useState } from "react";
import { day } from "../../shared/dates.ts";
import { useAccountFacts } from "../../shared/history.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { TopicDetails, dueText, type Mode } from "./TopicDetails.tsx";
import { TopicForm } from "./TopicForm.tsx";
import { missingLessons } from "./interview.ts";
import { dueFrom } from "./schedule.ts";
import "../../ui/records.css";

export default function Learn(track: Track) {
  const { records } = track;
  const counts = useAccountFacts().topics;
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [open, setOpen] = useState<{ id: string; mode: Mode }>();
  const [adding, add] = useState(false);
  const topics = children(records, "topic");
  const missing = missingLessons(topics);
  const inUse = topics
    .filter(active)
    .map((topic) => ({ topic, due: dueFrom(counts, topic) }));
  const due = inUse
    .filter((t) => t.due && t.due <= day())
    .sort((a, b) => a.due.localeCompare(b.due));
  const archive = subject === "Archived topics";
  const term = query.trim().toLowerCase();
  const matches = topics.filter(
    (t) =>
      t.archived === archive &&
      (archive || !subject || t.body.subject === subject) &&
      (
        t.body.title +
        " " +
        t.body.cue +
        " " +
        t.body.subject +
        " " +
        (t.body.exercise ?? "")
      )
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
      {missing.length > 0 && (
        <details>
          <summary>Systems interview prep</summary>
          <p>
            Ten subjects, from operating systems to production recovery. Each
            25-minute lesson includes an interview question, a model answer and
            an exercise.
          </p>
          <p>
            Reviews start after your first practice on each topic. Existing and
            archived lessons stay unchanged.
          </p>
          <button
            disabled={track.busy}
            onClick={() =>
              track.save(missing, () => {
                setQuery("");
                setSubject("");
              })
            }
          >
            Add {missing.length} interview topics
          </button>
        </details>
      )}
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
              const next = dueFrom(counts, t);
              const count = counts[t.id]?.attempts ?? 0;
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
