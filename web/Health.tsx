import { useState, type ReactNode } from "react";
import Food, { FoodToday } from "./Food";
import { day, type Item } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Removed, shortDate } from "./ui/Records";
import { active, children, type Category, type Rec, type Track } from "./track";
import {
  FtpForm,
  GoalForm,
  RideForm,
  SleepForm,
  SymptomForm,
} from "./TrainingForms";
import {
  adherence,
  changeText,
  exercises,
  ftpOn,
  goalProgress,
  goalUnit,
  hours,
  intensity,
  rideText,
  sessionText,
  sleepAverage,
  speed,
  symptomText,
  trend,
} from "./training";
import { monday, shift } from "./week";
import "./career.css";
import "./health.css";

const kinds = {
  ride: "ride",
  ftp: "FTP",
  goal: "goal",
  sleep: "sleep",
  symptom: "symptom",
} as const;
type Kind = keyof typeof kinds;
type Open =
  | { kind: Kind; id?: string }
  | { kind: "exercise"; id: string; category: Category };
type Props = Track & { items: Item[]; open: (what: Open) => void };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const label = (r: Rec) =>
  r.kind === "ride"
    ? shortDate(r.body.day) + " · " + rideText(r.body)
    : r.kind === "ftp"
      ? shortDate(r.body.day) + " · " + r.body.watts + " W"
      : r.kind === "sleep"
        ? shortDate(r.body.day) + " · " + hours(r.body.minutes)
        : r.kind === "symptom"
          ? shortDate(r.body.day) + " · " + symptomText(r.body)
          : r.kind === "goal"
            ? r.body.metric
            : "";
const figure = (metric: Rec<"goal">["body"]["metric"], value: number) =>
  metric === "Sleep" || metric === "Ride time" ? hours(value) : String(value);

function DistanceTrend({ records }: { records: Rec[] }) {
  const days = trend(records, day());
  const known = days.filter((d) => d.km !== null);
  const maximum = Math.max(1, ...known.map((d) => d.km!));
  const sum = Math.round(known.reduce((n, d) => n + d.km!, 0) * 100) / 100;
  return (
    <section aria-label="Cycling distance">
      <h2>Cycling distance</h2>
      <p className="distance">
        {known.length ? (
          <>
            {sum} <span>km</span>
          </>
        ) : (
          "–"
        )}
      </p>
      <small>
        Last 7 days ·{" "}
        {known.length
          ? plural(known.length, "day") + " recorded"
          : "nothing recorded"}
      </small>
      <ol className="trend">
        {days.map(({ day: date, km, rides }) => (
          <li key={date}>
            <time dateTime={date}>
              {date === day()
                ? "Today"
                : new Date(date).toLocaleDateString("en-IN", {
                    weekday: "short",
                    timeZone: "UTC",
                  })}
            </time>
            <span>
              {km !== null ? km + " km" : rides ? "No distance" : "Not logged"}
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 100"
              preserveAspectRatio="none"
            >
              {km === null ? (
                <path
                  d="M12 0V100"
                  stroke="currentColor"
                  strokeDasharray="3 5"
                />
              ) : (
                <rect
                  x="0"
                  y={100 - (km / maximum) * 100}
                  width="24"
                  height={(km / maximum) * 100}
                  rx="3"
                  fill="currentColor"
                />
              )}
            </svg>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Goals({ records, busy, save, open }: Props) {
  const goals = children(records, "goal");
  return (
    <section className="career" aria-label="Training goals">
      <div className="bar sectionBar">
        <h2>Goals</h2>
        <button aria-haspopup="dialog" onClick={() => open({ kind: "goal" })}>
          + New goal
        </button>
      </div>
      {!goals.some(active) && <p>Set a goal to compare with what you log.</p>}
      {goals.filter(active).map((g) => {
        const { metric, value, from, due } = g.body;
        const started = from <= day();
        const { actual, missing, reached } = goalProgress(g, records, day());
        return (
          <button
            className="card"
            key={g.id}
            aria-haspopup="dialog"
            onClick={() => open({ kind: "goal", id: g.id })}
          >
            {metric}:{" "}
            {started &&
              (actual === null ? "nothing recorded" : figure(metric, actual)) +
                " of "}
            {figure(metric, value)}
            {metric === "Sleep"
              ? " a night"
              : metric === "Ride time"
                ? " a week"
                : " " + goalUnit[metric]}
            <small>
              {[
                !started
                  ? "Starts " + shortDate(from)
                  : metric === "FTP"
                    ? "Latest FTP"
                    : from > monday(day())
                      ? "Since " + shortDate(from)
                      : "This week",
                reached && "Reached",
                missing > 0 &&
                  plural(missing, "ride") +
                    (metric === "Ride time"
                      ? " without a duration"
                      : " without a distance"),
                due && "by " + shortDate(due),
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </button>
        );
      })}
      <Removed
        items={goals}
        busy={busy}
        label={label}
        restore={(r) => save([r])}
      />
    </section>
  );
}

function Overview(props: Props & { food: () => void }) {
  const { records, items, food } = props;
  const now = (metric: Rec<"goal">["body"]["metric"]) =>
    goalProgress(
      {
        kind: "goal",
        id: "",
        parent: null,
        archived: false,
        body: { metric, value: 1, from: "", due: "", note: "" },
      },
      records,
      day(),
    ).actual;
  const night = children(records, "sleep").find(
    (r) => active(r) && r.body.day === day(),
  );
  const [km, time, rides, gym, ftp] = (
    ["Ride distance", "Ride time", "Rides", "Gym sessions", "FTP"] as const
  ).map(now);
  const rehab = adherence(records, items, shift(day(), -6), day());
  const rows: [string, string][] = [
    [
      "Cycling this week",
      rides === null
        ? "Not logged"
        : [
            km !== null && km + " km",
            time !== null && hours(time),
            plural(rides, "ride"),
          ]
            .filter(Boolean)
            .join(" · "),
    ],
    ["Sleep last night", night ? hours(night.body.minutes) : "Not logged"],
    ["Gym this week", gym === null ? "Not logged" : plural(gym, "session")],
    [
      "Rehab, last 7 days",
      rehab.prescribed
        ? `${rehab.done} of ${rehab.prescribed} done` +
          (rehab.partial ? `, ${rehab.partial} partly done` : "")
        : "Nothing prescribed",
    ],
    ["FTP", ftp === null ? "Not logged" : ftp + " W"],
  ];
  return (
    <div className="health">
      <div className="overview">
        <section aria-label="Summary">
          <h2>Summary</h2>
          <dl>
            {rows.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <DistanceTrend records={records} />
      </div>
      <Goals {...props} />
      <FoodToday records={records} home={props.home} open={food} />
    </div>
  );
}

// The latest entries first, with the rest one tap away.
function Table({
  name,
  heads,
  rows,
  empty,
}: {
  name: string;
  heads: [string, string, string, string];
  rows: {
    id: string;
    open: () => void;
    title: string;
    detail: string;
    cells: [ReactNode, ReactNode, ReactNode];
  }[];
  empty: string;
}) {
  const [all, showAll] = useState(false);
  if (!rows.length) return <p className="empty">{empty}</p>;
  return (
    <>
      <table aria-label={name}>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {(all ? rows : rows.slice(0, 30)).map((r) => (
            <tr key={r.id}>
              <td>
                <button aria-haspopup="dialog" onClick={r.open}>
                  {r.title}
                  {r.detail && <small>{r.detail}</small>}
                </button>
              </td>
              {r.cells.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
              <td aria-hidden="true">›</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!all && rows.length > 30 && (
        <button onClick={() => showAll(true)}>
          Show {rows.length - 30} earlier
        </button>
      )}
    </>
  );
}
const latest = <K extends "ride" | "ftp" | "sleep" | "symptom">(
  records: Rec[],
  kind: K,
) =>
  (children(records, kind) as Rec<"ride" | "ftp" | "sleep" | "symptom">[])
    .filter(active)
    .reverse()
    .sort((a, b) => b.body.day.localeCompare(a.body.day)) as Rec<K>[];

function Rides({ records, busy, save, open }: Props) {
  const ftps = latest(records, "ftp");
  const now = ftpOn(records, day());
  return (
    <>
      <div className="trainingBar">
        <button aria-haspopup="dialog" onClick={() => open({ kind: "ride" })}>
          + Log ride
        </button>
        <button aria-haspopup="dialog" onClick={() => open({ kind: "ftp" })}>
          + Log FTP
        </button>
      </div>
      <Table
        name="Rides"
        heads={["Ride", "Distance", "Duration", "Average power"]}
        empty="Rides you log appear here."
        rows={latest(records, "ride").map((r) => {
          const { km, minutes, power, time, note } = r.body;
          const share = intensity(records, r.body);
          const pace = speed(r.body);
          return {
            id: r.id,
            open: () => open({ kind: "ride", id: r.id }),
            title: shortDate(r.body.day),
            detail: [time, note].filter(Boolean).join(" · "),
            cells: [
              km === null ? "No distance" : km + " km",
              minutes === null
                ? "No duration"
                : hours(minutes) + (pace === null ? "" : ` · ${pace} km/h`),
              power === null
                ? "No power"
                : power + " W" + (share === null ? "" : ` · ${share}% of FTP`),
            ],
          };
        })}
      />
      <Removed
        items={children(records, "ride")}
        busy={busy}
        label={label}
        restore={(r) => save([r])}
      />
      <section aria-label="FTP history">
        <h3>FTP {now === null ? "not logged" : now + " W"}</h3>
        {ftps.map((r) => (
          <button
            className="card"
            key={r.id}
            aria-haspopup="dialog"
            onClick={() => open({ kind: "ftp", id: r.id })}
          >
            {r.body.watts} W
            <small>
              From {shortDate(r.body.day)}
              {r.body.note && " · " + r.body.note}
            </small>
          </button>
        ))}
        <Removed
          items={children(records, "ftp")}
          busy={busy}
          label={label}
          restore={(r) => save([r])}
        />
      </section>
    </>
  );
}

function Exercises({
  records,
  category,
  open,
}: Props & { category: Category }) {
  return (
    <Table
      name={category + " exercises"}
      heads={["Exercise", "Last session", "Against the one before", "Sessions"]}
      empty={`Log a ${category} step from its block, and it appears here.`}
      rows={exercises(records, category).map((e) => {
        const [last, before] = e.sessions;
        const change =
          last.body.sets?.length && before?.body.sets?.length
            ? changeText(last.body.sets, before.body.sets)
            : "";
        return {
          id: e.item,
          open: () => open({ kind: "exercise", id: e.item, category }),
          title: e.title,
          detail: shortDate(last.body.day),
          cells: [
            sessionText(last.body),
            change || "Nothing to compare",
            plural(e.sessions.length, "session"),
          ],
        };
      })}
    />
  );
}

function Rehab(props: Props) {
  const { records, items, busy, save, open } = props;
  return (
    <>
      <section aria-label="Adherence">
        <h3>Prescribed exercises</h3>
        <dl>
          {[7, 28].map((days) => {
            const c = adherence(records, items, shift(day(), 1 - days), day());
            return (
              <div key={days}>
                <dt>Last {days} days</dt>
                <dd>
                  {c.prescribed
                    ? [
                        `${c.done} of ${c.prescribed} done`,
                        c.partial && c.partial + " partly done",
                        c.skipped && c.skipped + " skipped",
                        c.unlogged && c.unlogged + " not logged",
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : "Nothing prescribed"}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
      <Exercises {...props} category="Rehab" />
      <section aria-label="Symptoms">
        <div className="bar sectionBar">
          <h3>Symptoms</h3>
          <button
            aria-haspopup="dialog"
            onClick={() => open({ kind: "symptom" })}
          >
            + Log symptom
          </button>
        </div>
        <Table
          name="Symptoms"
          heads={["Symptom", "Severity", "When", "Time"]}
          empty="Symptoms you log appear here."
          rows={latest(records, "symptom").map((r) => ({
            id: r.id,
            open: () => open({ kind: "symptom", id: r.id }),
            title: r.body.area + " · " + r.body.type,
            detail: [shortDate(r.body.day), r.body.note]
              .filter(Boolean)
              .join(" · "),
            cells: [
              r.body.severity === null
                ? "Not rated"
                : r.body.severity + " of 10",
              r.body.when || "Not given",
              r.body.time || "",
            ],
          }))}
        />
        <Removed
          items={children(records, "symptom")}
          busy={busy}
          label={label}
          restore={(r) => save([r])}
        />
      </section>
    </>
  );
}

function Sleep({ records, busy, save, open }: Props) {
  const { minutes, nights } = sleepAverage(records, day());
  return (
    <>
      <div className="trainingBar">
        <button aria-haspopup="dialog" onClick={() => open({ kind: "sleep" })}>
          + Log sleep
        </button>
      </div>
      <p>
        {minutes === null
          ? "No nights recorded in the last 7 days."
          : `Average ${hours(minutes)} over ${nights} of the last 7 nights.`}
      </p>
      <Table
        name="Sleep"
        heads={["Morning", "Asleep", "In bed to up", "Quality"]}
        empty="Nights you log appear here."
        rows={latest(records, "sleep").map((r) => ({
          id: r.id,
          open: () => open({ kind: "sleep", id: r.id }),
          title: shortDate(r.body.day),
          detail: r.body.note,
          cells: [
            hours(r.body.minutes),
            r.body.bed || r.body.wake
              ? (r.body.bed || "?") + " – " + (r.body.wake || "?")
              : "Times not given",
            r.body.quality === null ? "Not rated" : r.body.quality + " of 5",
          ],
        }))}
      />
      <Removed
        items={children(records, "sleep")}
        busy={busy}
        label={label}
        restore={(r) => save([r])}
      />
    </>
  );
}

function ExerciseHistory({
  records,
  id,
  category,
}: {
  records: Rec[];
  id: string;
  category: Category;
}) {
  const found = exercises(records, category).find((e) => e.item === id);
  return found?.sessions.map((s, i) => {
    const before = found.sessions[i + 1]?.body.sets;
    const change =
      s.body.sets?.length && before?.length
        ? changeText(s.body.sets, before)
        : "";
    return (
      <div className="round" key={s.id}>
        <time dateTime={s.body.day}>{shortDate(s.body.day)}</time>
        <b>{sessionText(s.body)}</b>
        {change && <p>{change}</p>}
        {s.body.note && <p>{s.body.note}</p>}
      </div>
    );
  });
}

const tabs = ["Overview", "Rides", "Gym", "Rehab", "Sleep", "Food"] as const;
export default function Health({ items, ...track }: Track & { items: Item[] }) {
  const { records, busy, save } = track;
  const [tab, go] = useState<(typeof tabs)[number]>("Overview");
  const [opened, open] = useState<Open>();
  const props = { ...track, items, open };
  const close = () => open(undefined);
  const record =
    opened?.id !== undefined
      ? records.find((r) => r.kind === opened.kind && r.id === opened.id)
      : undefined;
  const form = { ...track, done: close, cancel: close };
  return (
    <>
      <div className="career">
        <div className="switcher" role="group" aria-label="Health views">
          {tabs.map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => go(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === "Overview" ? (
        <Overview {...props} food={() => go("Food")} />
      ) : (
        <div className="career">
          {tab === "Rides" && <Rides {...props} />}
          {tab === "Gym" && <Exercises {...props} category="Gym" />}
          {tab === "Rehab" && <Rehab {...props} />}
          {tab === "Sleep" && <Sleep {...props} />}
          {tab === "Food" && <Food {...track} />}
        </div>
      )}
      {opened && (
        <div className="career">
          <Drawer
            title={
              opened.kind === "exercise"
                ? (children(records, "library").find((l) => l.id === opened.id)
                    ?.body.title ?? "Exercise")
                : (record ? "Edit " : "Log ") + kinds[opened.kind]
            }
            subtitle={opened.kind === "exercise" ? opened.category : "Health"}
            onClose={close}
          >
            {opened.kind === "exercise" ? (
              <ExerciseHistory
                records={records}
                id={opened.id}
                category={opened.category}
              />
            ) : opened.kind === "ride" ? (
              <RideForm {...form} record={record as Rec<"ride">} />
            ) : opened.kind === "ftp" ? (
              <FtpForm {...form} record={record as Rec<"ftp">} />
            ) : opened.kind === "goal" ? (
              <GoalForm {...form} record={record as Rec<"goal">} />
            ) : opened.kind === "sleep" ? (
              <SleepForm {...form} record={record as Rec<"sleep">} />
            ) : (
              <SymptomForm {...form} record={record as Rec<"symptom">} />
            )}
            {record && (
              <button
                disabled={busy}
                onClick={() => save([{ ...record, archived: true }], close)}
              >
                Archive {kinds[record.kind as Kind]}
              </button>
            )}
          </Drawer>
        </div>
      )}
    </>
  );
}
