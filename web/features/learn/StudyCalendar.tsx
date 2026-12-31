import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { period, useAccountFacts, useHistory } from "../../shared/history.ts";
import { plural } from "../../shared/plural.ts";
import { active, children } from "../../shared/records.ts";
import { Calendar, useCalendar, type DayRow } from "../../ui/Calendar.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import {
  isRevision,
  isStudy,
  reviewsOf,
  stateOf,
  topicsOf,
  type Review,
} from "./sessions.ts";

export const shows = ["Study and recall", "Study", "Recall"] as const;
export type Shown = (typeof shows)[number];

function Row({
  when,
  title,
  about,
  state,
  late,
  closed,
  open,
}: {
  when: string;
  title: string;
  about: string;
  state: string;
  late?: boolean;
  closed?: boolean;
  open: () => void;
}) {
  return (
    <button
      className={"planRow" + (closed ? " closed" : "")}
      aria-haspopup="dialog"
      onClick={open}
    >
      <time>{when}</time>
      <span>
        {title}
        <small>
          {about} ·{" "}
          <span className={late ? "overdue" : undefined}>{state}</span>
        </small>
      </span>
    </button>
  );
}

// Sessions, reviews that come and practice that was logged, in one calendar.
// The blocks are those of Today and Planner. Nothing here is a copy.
export function StudyCalendar({
  items,
  records,
  topics,
  show,
  narrowed,
  openSession,
  openTopic,
}: {
  items: Item[];
  records: Rec[];
  // The topics that the filters leave.
  topics: Rec<"topic">[];
  show: Shown;
  // Whether a filter leaves out blocks without a topic.
  narrowed: boolean;
  openSession: (item: Item) => void;
  openTopic: (topic: Rec<"topic">, recall: boolean) => void;
}) {
  const calendar = useCalendar();
  const today = day();
  const history = useHistory(
    period(["agenda", "learning"], calendar.start, calendar.end),
  );
  const counts = useAccountFacts().topics;
  const found = new Map(topics.map((t) => [t.id, t]));
  const blocks = items.filter((i) => {
    if (!isStudy(i)) return false;
    if (show !== "Study and recall" && isRevision(i) !== (show === "Recall"))
      return false;
    return !narrowed || topicsOf(records, i.id).some((t) => found.has(t.id));
  });
  const reviews =
    show === "Study" ? [] : reviewsOf([...found.values()], counts, today);
  const logs = children(records, "log").filter(
    (l) =>
      active(l) &&
      found.has(l.parent!) &&
      (show === "Study and recall" ||
        (l.body.type === "Recall") === (show === "Recall")),
  );
  const sessionRow = (item: Item, dated = false): DayRow => {
    const state = stateOf(item, today);
    const closed = item.status !== "Pending";
    return {
      key: item.id,
      title: item.title,
      look: closed ? "closed" : state === "Overdue" ? "late" : "",
      row: (
        <Row
          key={item.id}
          when={
            dated && item.date
              ? shortDate(item.date)
              : item.time || (item.date ? "Anytime" : "No day")
          }
          title={item.title}
          about={[
            ...new Set(topicsOf(records, item.id).map((t) => t.body.subject)),
            item.timing ? item.timing.minutes + " min" : "Study",
          ].join(" · ")}
          state={item.date ? state : "Unscheduled"}
          late={state === "Overdue"}
          closed={closed}
          open={() => openSession(item)}
        />
      ),
    };
  };
  const reviewRow = (r: Review, dated = false): DayRow => {
    // The cue, as the name of the topic can be the answer.
    const title = r.topic.body.cue || r.topic.body.title;
    const key = "review-" + r.topic.id + r.date;
    return {
      key,
      title,
      look: r.state === "Overdue" ? "late" : "",
      row: (
        <Row
          key={key}
          when={dated ? shortDate(r.date) : "Recall"}
          title={title}
          about={r.topic.body.subject + " · Review"}
          state={r.state}
          late={r.state === "Overdue"}
          open={() => openTopic(r.topic, r.state !== "Planned")}
        />
      ),
    };
  };
  const logRow = (l: Rec<"log">): DayRow => {
    const topic = found.get(l.parent!)!;
    const recall = l.body.type === "Recall";
    return {
      key: l.id,
      title: topic.body.title,
      look: "closed",
      row: (
        <Row
          key={l.id}
          when={recall ? "Recall" : "Attempt"}
          title={topic.body.title}
          about={
            topic.body.subject +
            " · " +
            (recall
              ? l.body.passed
                ? "Recalled"
                : "Missed"
              : l.body.passed
                ? "Solved"
                : "Not solved")
          }
          state="Completed"
          closed
          open={() => openTopic(topic, false)}
        />
      ),
    };
  };
  const byTime = (a: Item, b: Item) =>
    (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99"));
  const late = [
    ...blocks
      .filter((i) => stateOf(i, today) === "Overdue")
      .sort(byTime)
      .map((i) => sessionRow(i, true)),
    ...reviews
      .filter((r) => r.state === "Overdue")
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => reviewRow(r, true)),
  ];
  const waiting = blocks.filter((i) => !i.date && i.status === "Pending");
  const on = (date: string) => [
    ...blocks
      .filter((i) => i.date === date)
      .sort(byTime)
      .map((i) => sessionRow(i)),
    ...reviews.filter((r) => r.date === date).map((r) => reviewRow(r)),
    ...logs.filter((l) => l.body.day === date).map(logRow),
  ];
  const about = (date: string) => {
    const here = blocks.filter((i) => i.date === date);
    const minutes = here
      .filter((i) => i.status !== "Skipped")
      .reduce((sum, i) => sum + (i.timing?.minutes ?? 0), 0);
    const review = reviews.filter((r) => r.date === date).length;
    return [
      minutes && minutes + " min planned",
      here.length && plural(here.length, "session"),
      review && plural(review, "review"),
    ]
      .filter(Boolean)
      .join(" · ");
  };
  return (
    <>
      {late.length > 0 && (
        <section aria-label="Overdue">
          <h2>
            Overdue <span>{late.length}</span>
          </h2>
          {late.map((r) => r.row)}
        </section>
      )}
      <Loaded {...history} keep>
        <Calendar
          label="Learning calendar"
          calendar={calendar}
          on={on}
          about={about}
        />
      </Loaded>
      {waiting.length > 0 && (
        <section aria-label="Unscheduled sessions">
          <h2>
            Unscheduled <span>{waiting.length}</span>
          </h2>
          {waiting.map((i) => sessionRow(i).row)}
        </section>
      )}
    </>
  );
}
