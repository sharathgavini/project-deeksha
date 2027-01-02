import { FilterFold } from "../../ui/FilterFold.tsx";
import { Short } from "../../ui/Short.tsx";
import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { useAccountFacts } from "../../shared/history.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { PlanDetails } from "./PlanDetails.tsx";
import { PlanForm } from "./PlanForm.tsx";
import { SessionForm, type PutStudy } from "./SessionForm.tsx";
import { shows, StudyCalendar, type Shown } from "./StudyCalendar.tsx";
import { TopicDetails, dueText, type Mode } from "./TopicDetails.tsx";
import { TopicForm } from "./TopicForm.tsx";
import { missingLessons } from "./interview.ts";
import { dueFrom } from "./schedule.ts";
import { sessionsOf } from "./sessions.ts";
import "../../ui/records.css";
import "./learn.css";

export default function Learn({
  items,
  put,
  openSession,
  ...track
}: Track & {
  // Also the removed ones, for the plans that list them.
  items: Item[];
  put: PutStudy;
  // The details of a block, as in Today and Planner.
  openSession: (item: Item) => void;
}) {
  const { records, busy, error } = track;
  const counts = useAccountFacts().topics;
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [open, setOpen] = useState<{ id: string; mode: Mode }>();
  const [adding, add] = useState<
    "topic" | "session" | "plan" | { topic: Rec<"topic"> }
  >();
  const [show, setShow] = useState<Shown>(shows[0]);
  const [openPlan, showPlan] = useState<string>();
  const plans = children(records, "studyPlan");
  const plan = plans.find((p) => p.id === openPlan);
  const done = () => add(undefined);
  const form = { records, busy, error, put, cancel: done };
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
  const planRow = (p: Rec<"studyPlan">) => {
    const left = sessionsOf(p.body, items).filter(
      (i) => i.status === "Pending" && !i.removed,
    );
    const next = left
      .map((i) => i.date)
      .filter((d) => d >= day())
      .sort()[0];
    return (
      <button
        key={p.id}
        className="planRow item"
        aria-haspopup="dialog"
        onClick={() => showPlan(p.id)}
      >
        <span>
          {p.body.title}
          <small>
            {p.archived
              ? "Archived"
              : (left.length ? left.length + " to do" : "Nothing left to do") +
                (next ? " · Next " + shortDate(next) : "")}
          </small>
        </span>
      </button>
    );
  };
  const shelved = plans.filter((p) => p.archived);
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
      {/* A session and a plan need a topic first. */}
      <div className={topics.length || plans.length ? "panel" : "panel void"}>
        <div className={topics.length ? "studyFilters" : "studyFilters void"}>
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
            <FilterFold active={+!!subject + +(show !== shows[0])}>
              <label>
                Subject
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                >
                  <option value="">All subjects</option>
                  {[...new Set(inUse.map((t) => t.topic.body.subject))].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                  <option>Archived topics</option>
                </select>
              </label>
              <label>
                Show
                <select
                  value={show}
                  onChange={(e) => setShow(shows[e.target.selectedIndex])}
                >
                  {shows.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </FilterFold>
          </div>
        </div>
        {!archive && (
          <div className="actions">
            <button aria-haspopup="dialog" onClick={() => add("session")}>
              + New session
            </button>
            <button aria-haspopup="dialog" onClick={() => add("plan")}>
              + New study plan
            </button>
          </div>
        )}
      </div>
      {!archive && (
        <>
          <StudyCalendar
            items={items}
            records={records}
            topics={matches}
            show={show}
            narrowed={!!(term || subject)}
            openSession={openSession}
            openTopic={(topic, recall) =>
              setOpen({ id: topic.id, mode: recall ? "recall" : "details" })
            }
          />
          {plans.length > 0 && (
            <section aria-label="Study plans">
              <h2>
                Study plans <span>{plans.length - shelved.length}</span>
              </h2>
              {plans.filter((p) => !p.archived).map(planRow)}
              {shelved.length > 0 && (
                <details>
                  <summary>Archived plans ({shelved.length})</summary>
                  {shelved.map(planRow)}
                </details>
              )}
            </section>
          )}
        </>
      )}
      <div className="panel">
        <div className="bar">
          <h2>
            Topics <span aria-live="polite">{matches.length}</span>
          </h2>
        </div>
        <div className="actions">
          <button aria-haspopup="dialog" onClick={() => add("topic")}>
            + New topic
          </button>
        </div>
        {missing.length > 0 && (
          <details>
            <summary>Systems interview prep</summary>
            <p>
              Ten subjects, from operating systems to production recovery. Each
              25-minute lesson includes an interview question, a model answer
              and an exercise.
            </p>
            <p>
              Reviews start after your first practice on each topic. Existing
              and archived lessons stay unchanged.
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
              <Short
                rows={matches.map((t) => {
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
              />
            </tbody>
          </table>
        )}
        {!matches.length && (
          <p className={topics.length ? "empty" : "empty void"} role="status">
            {topics.length
              ? "No matching topics"
              : "Topics you add appear here with their next recall date."}
          </p>
        )}
      </div>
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
            plan={() => {
              setOpen(undefined);
              add({ topic: selected });
            }}
          />
        </Drawer>
      )}
      {plan && (
        <PlanDetails
          {...form}
          plan={plan}
          items={items}
          open={(item) => {
            showPlan(undefined);
            openSession(item);
          }}
          close={() => showPlan(undefined)}
        />
      )}
      {adding && (
        <Drawer
          title={
            adding === "topic"
              ? "New topic"
              : adding === "plan"
                ? "New study plan"
                : "New session"
          }
          subtitle="Learn"
          onClose={done}
        >
          {adding !== "topic" && !topics.some(active) ? (
            <p>Add a topic first. A session is always about one.</p>
          ) : adding === "topic" ? (
            <TopicForm {...track} done={done} cancel={done} />
          ) : adding === "plan" ? (
            <PlanForm {...form} items={items} done={done} />
          ) : (
            <SessionForm
              {...form}
              topic={adding === "session" ? undefined : adding.topic}
              date={day()}
              done={done}
            />
          )}
        </Drawer>
      )}
    </div>
  );
}
