import { MoreActions } from "../../ui/MoreActions.tsx";
import { plural } from "../../shared/plural.ts";
import { lazy, useEffect, useMemo, useRef, useState } from "react";
import { glide } from "../../ui/motion/motion.ts";
import { standouts } from "./figureInsights.ts";
import { DailyNoteCard, type NoteSource } from "./DailyNoteCard.tsx";
import { Insights } from "./Insights.tsx";
import { toTop } from "../../ui/motion/scroll.ts";
import type {
  GarminCyclingDay,
  GarminCyclingHistory,
} from "../../../src/contracts/garmin.ts";
import type { Data } from "../../../src/contracts/plan.ts";
import { measures, type Measure } from "../../../src/contracts/progress.ts";
import { day, monday, shift, shortDate } from "../../shared/dates.ts";
import { downloadFile } from "../../shared/download.ts";
import {
  period,
  together,
  useHasOlder,
  useHistory,
  useView,
} from "../../shared/history.ts";
import { children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { GoalsView } from "./GoalsView.tsx";
import { OverviewView } from "./OverviewView.tsx";
import { PatternsView } from "./PatternsView.tsx";
import {
  CheckinForm,
  GoalForm,
  MeasureRecords,
  ReflectionForm,
} from "./ProgressForms.tsx";
import { liftsFrom, report, monthStart } from "./progressMetrics.ts";
import { title } from "./progressText.ts";
import { ReviewView } from "./ReviewView.tsx";
import { goalsIn, weekProgress } from "./weekProgress.ts";
import "../../ui/records.css";
import "./progress.css";

import type { Restore } from "../../../src/contracts/reporting.ts";
const Reporting = lazy(() => import("./Reporting.tsx"));
const BodyView = lazy(() => import("./BodyView.tsx"));
const tabs = ["Overview", "Goals", "Patterns", "Review", "Body"] as const;
type Tab = (typeof tabs)[number];
type Panel = "records" | "checkin" | "goal" | "reflection";

// Owns what is being looked at: the week, the measure, the view and the open
// panel. Every view gets the same worked-out week.
export default function Progress({
  schedule,
  entriesOpen,
  restore,
  revision,
  items,
  modes,
  records,
  save,
  busy,
  error,
  garminCycling,
  readNote,
  removeNote,
}: Track &
  NoteSource &
  Pick<Data, "items" | "modes"> & {
    schedule: (rows: Data["items"], done: () => void) => void;
    entriesOpen: () => void;
    restore: Restore;
    revision: number;
    garminCycling?: (
      start: string,
      end: string,
    ) => Promise<GarminCyclingHistory>;
  }) {
  const today = day();
  const [week, setWeek] = useState(monday(today));
  const end = shift(week, 6) > today ? today : shift(week, 6);
  const [tab, setTab] = useState<Tab>("Overview");
  const [k, pick] = useState<Measure>("weight");
  const [range, zoom] = useState(8);
  const [exercise, choose] = useState("");
  const [inspect, expand] = useState(false);
  const [checkDay, setCheckDay] = useState("");
  const [panel, open] = useState<Panel>();
  const [digestCopied, setDigestCopied] = useState(false);
  const [garminRides, setGarminRides] = useState<GarminCyclingDay[]>([]);
  const area = useRef<HTMLDivElement>(null);
  const strength = goalsIn(records).find((g) => g.body.metric === "strength");
  const older = useHasOlder();
  const all = useView(older ? { view: "exercises", category: "Gym" } : null);
  const monthly =
    (range === 3 || range === 6 || range === 12) &&
    (tab === "Overview" || tab === "Patterns");
  const earliest = monthly ? monthStart(end, -11) : shift(week, -49);
  useEffect(() => {
    if (!garminCycling) return;
    let alive = true;
    void garminCycling(earliest, end)
      .then((res) => {
        if (alive) setGarminRides(res.days);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [garminCycling, earliest, end]);
  const weeks = useHistory(
    period(["agenda", "food", "training", "learning", "review"], earliest, end),
  );
  const loaded = together(weeks, all);
  const lifts = all.data?.exercises;
  const r = useMemo(
    () =>
      report(
        records,
        items,
        modes,
        end,
        exercise || strength?.body.exercise,
        lifts && liftsFrom(lifts),
        monthly,
        garminRides,
      ),
    [
      records,
      items,
      modes,
      end,
      exercise,
      strength,
      lifts,
      monthly,
      garminRides,
    ],
  );
  const progress = weekProgress(r, { records, items, modes });
  const notable = useMemo(
    () => standouts(r, weekProgress(r, { records, items, modes }).goalFor),
    [r, records, items, modes],
  );
  const { selected, improved, away, describe, facts } = progress;
  const foodDays = new Set(
    children(records, "food")
      .filter((f) => !f.archived && f.body.day >= week && f.body.day <= end)
      .map((f) => f.body.day),
  ).size;
  const close = () => open(undefined);
  const form = { progress, busy, error, save, close };
  function show(m: Measure) {
    glide(
      () => {
        pick(m);
        expand(true);
        setTab("Overview");
      },
      () => {
        if (window.innerWidth <= 1000) {
          area.current?.focus();
          area.current?.scrollIntoView({ block: "start" });
        } else if (
          tab !== "Overview" ||
          area.current!.getBoundingClientRect().top < 85
        )
          toTop();
      },
    );
  }
  const selectTab = (t: Tab) => {
    glide(() => {
      setTab(t);
      expand(false);
    }, toTop);
  };
  return (
    <div className="pg">
      <div className="pg-tabs">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => selectTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="pg-strip">
        <div className="pg-date">
          <button
            aria-label="Previous progress week"
            onClick={() => setWeek(shift(week, -7))}
          >
            ‹
          </button>
          <label className="datePicker">
            <span>
              {shortDate(week).split(" ").slice(0, 2).join(" ")} –{" "}
              {shortDate(end)}
            </span>
            <input
              type="date"
              aria-label="Jump to week"
              min="0002-01-01"
              max={today}
              value={week}
              onChange={({ currentTarget }) => {
                if (currentTarget.validity.valid && currentTarget.value)
                  setWeek(monday(currentTarget.value));
              }}
            />
          </label>
          <button
            aria-label="Next progress week"
            disabled={end === today}
            onClick={() => setWeek(shift(week, 7))}
          >
            ›
          </button>
        </div>
        {loaded.state === "ready" && (
          <small>
            {selected.length || foodDays
              ? [
                  `${selected.length} of ${measures.length} areas logged`,
                  foodDays && plural(foodDays, "food day") + " logged",
                  improved.length && `${improved.length} closer to goal`,
                  away.length && `${away.length} further away`,
                  r.minimum && plural(r.minimum, "minimum day"),
                  r.recovery && plural(r.recovery, "recovery day"),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Nothing logged in this week yet."}
          </small>
        )}
        <div className="actions">
          <button
            onClick={() => {
              setCheckDay(end);
              open("checkin");
            }}
          >
            + Daily check-in
          </button>
          <MoreActions name="Share">
            <button
              type="button"
              onClick={() => {
                const md = [
                  `# Deeksha week of ${shortDate(week)}`,
                  `- Areas logged: ${selected.length} of ${measures.length}`,
                  `- Closer to goal: ${improved.length}`,
                  `- Further away: ${away.length}`,
                  `- Minimum days: ${r.minimum} · Recovery days: ${r.recovery}`,
                ].join("\n");
                void navigator.clipboard
                  ?.writeText(md)
                  .then(() => {
                    setDigestCopied(true);
                    setTimeout(() => setDigestCopied(false), 1800);
                  })
                  .catch(() => {});
              }}
            >
              {digestCopied ? "Copied digest" : "Copy digest"}
            </button>
            <button
              type="button"
              onClick={() => {
                const cell = (v: unknown) =>
                  `"${String(v ?? "").replaceAll('"', '""')}"`;
                const rows: string[] = ["date,kind,title,value,unit,note"];
                for (const f of children(records, "food"))
                  rows.push(
                    [
                      f.body.day,
                      "food",
                      f.body.title,
                      f.body.portions ?? "",
                      "portions",
                      f.body.note,
                    ]
                      .map(cell)
                      .join(","),
                  );
                for (const d of children(records, "drink"))
                  rows.push(
                    [
                      d.body.day,
                      "drink",
                      d.body.title,
                      d.body.ml ?? "",
                      "ml",
                      d.body.note,
                    ]
                      .map(cell)
                      .join(","),
                  );
                for (const s of children(records, "supplement"))
                  rows.push(
                    [
                      s.body.day,
                      "supplement",
                      s.body.title,
                      s.body.quantity ?? "",
                      s.body.unit,
                      s.body.note,
                    ]
                      .map(cell)
                      .join(","),
                  );
                for (const ride of children(records, "ride"))
                  rows.push(
                    [
                      ride.body.day,
                      "ride",
                      "Ride",
                      ride.body.km ?? "",
                      "km",
                      ride.body.note,
                    ]
                      .map(cell)
                      .join(","),
                  );
                for (const c of children(records, "checkin"))
                  rows.push(
                    [
                      c.body.day,
                      "checkin",
                      "Check-in",
                      c.body.kg ?? "",
                      "kg",
                      c.body.dayType,
                    ]
                      .map(cell)
                      .join(","),
                  );
                downloadFile(
                  `deeksha-${week}.csv`,
                  rows.join("\n"),
                  "text/csv;charset=utf-8",
                );
              }}
            >
              Export CSV
            </button>
          </MoreActions>
        </div>
      </div>
      {tab === "Overview" && !inspect && (
        <DailyNoteCard
          key={week}
          from={week}
          to={end}
          {...{ readNote, removeNote }}
        />
      )}
      <Loaded {...loaded}>
        {tab === "Overview" && !inspect && notable.length > 0 && (
          <section className="panel stand-out" aria-label="What stands out">
            <h2>What stands out</h2>
            <Insights list={notable} open={show} />
          </section>
        )}
        {tab === "Overview" && (
          <OverviewView
            progress={progress}
            measure={k}
            range={range}
            zoom={zoom}
            inspecting={inspect}
            detail={area}
            show={show}
            chooseExercise={choose}
            back={() => {
              glide(() => expand(false));
              toTop();
            }}
            editGoal={() => open("goal")}
            openRecords={() => open("records")}
            openReview={() => selectTab("Review")}
          />
        )}
        {tab !== "Overview" && (
          <div className="panel">
            {tab === "Review" && (
              <Reporting
                key={week}
                {...{ progress, busy, error, save, restore, revision }}
              />
            )}
            {tab === "Body" && (
              <BodyView
                key={week}
                {...{ schedule, items, records, today, busy, error, end }}
                edit={(d) => {
                  setCheckDay(d);
                  open("checkin");
                }}
              />
            )}
            {tab === "Goals" && (
              <GoalsView
                progress={progress}
                records={records}
                items={items}
                show={show}
                chooseExercise={choose}
                openOverview={() => selectTab("Overview")}
                busy={busy}
                error={error}
                save={save}
              />
            )}
            {tab === "Patterns" && (
              <PatternsView progress={progress} show={show} zoom={zoom} />
            )}
            {tab === "Review" && (
              <ReviewView
                progress={progress}
                show={show}
                editReflection={() => open("reflection")}
                entriesOpen={entriesOpen}
              />
            )}
          </div>
        )}
        {(tab === "Overview" || tab === "Patterns") && (
          <div className="pg-insights">
            {(["protein", "sleep", "learning"] as const)
              .filter((m) => r.now[m].value !== null)
              .map((m) => (
                <button key={m} onClick={() => show(m)}>
                  <span className="pg-kicker">{title(m)}</span>
                  <h3>{r.now[m].coverage}</h3>
                  <p>{facts[m] ?? describe(m)}</p>
                </button>
              ))}
          </div>
        )}
      </Loaded>
      {panel && (
        <Drawer
          title={
            panel === "records"
              ? title(k)
              : panel === "checkin"
                ? "Daily check-in"
                : panel === "reflection"
                  ? "Weekly reflection"
                  : title(k) + " goal"
          }
          subtitle={shortDate(week) + " – " + shortDate(end)}
          onClose={close}
        >
          {panel === "records" ? (
            <MeasureRecords progress={progress} measure={k} range={range} />
          ) : panel === "reflection" ? (
            <ReflectionForm {...form} />
          ) : panel === "checkin" ? (
            <CheckinForm
              {...form}
              checks={children(records, "checkin")}
              today={today}
              start={checkDay || end}
            />
          ) : (
            <GoalForm {...form} measure={k} />
          )}
        </Drawer>
      )}
    </div>
  );
}
