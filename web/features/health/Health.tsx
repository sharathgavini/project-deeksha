import { useEffect, useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shift, shortDate } from "../../shared/dates.ts";
import { completedTraining } from "./completedTraining.ts";
import { children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import Food from "../food/Food.tsx";
import { ExerciseHistory, Exercises } from "./Exercises.tsx";
import { GoalForm } from "./GoalForm.tsx";
import { Overview } from "./Overview.tsx";
import { Rehab } from "./Rehab.tsx";
import { FtpForm, RideForm } from "./RideForms.tsx";
import { Rides } from "./Rides.tsx";
import { Sleep } from "./Sleep.tsx";
import { SleepForm } from "./SleepForm.tsx";
import { SymptomForm } from "./SymptomForm.tsx";
import { kinds, type Kind, type Open } from "./healthView.ts";
import "./training.css";
import "../../ui/records.css";
import "./health.css";

import Recovery from "./Recovery.tsx";
import type {
  GarminCyclingDay,
  GarminCyclingHistory,
  GarminHistory,
} from "../../../src/contracts/garmin.ts";
const tabs = [
  "Overview",
  "Recovery",
  "Sleep",
  "Rides",
  "Gym",
  "Rehab",
  "Food",
] as const;
export default function Health({
  items,
  meals,
  garmin,
  garminActivities,
  ...track
}: Track & {
  items: Item[];
  meals: () => void;
  garmin: (end: string) => Promise<GarminHistory>;
  garminActivities?: (
    start: string,
    end: string,
    sport?: "cycling" | "strength",
  ) => Promise<GarminCyclingHistory>;
}) {
  const { records, busy, save } = track;
  const [tab, go] = useState<(typeof tabs)[number]>("Overview");
  const [opened, open] = useState<Open>();
  const [garminRides, setGarminRides] = useState<GarminCyclingDay[]>([]);
  const [garminGym, setGarminGym] = useState<GarminCyclingDay[]>([]);
  useEffect(() => {
    if (!garminActivities) return;
    if (tab !== "Rides" && tab !== "Gym") return;
    let alive = true;
    const end = day();
    const start = shift(end, tab === "Rides" ? -365 : -90);
    const sport = tab === "Rides" ? "cycling" : "strength";
    void garminActivities(start, end, sport)
      .then((res) => {
        if (!alive) return;
        if (tab === "Rides") setGarminRides(res.days);
        else setGarminGym(res.days);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [garminActivities, tab]);
  const props = { ...track, items, open };
  const completed =
    tab === "Gym" || tab === "Rides"
      ? completedTraining(items, records, day())[
          tab === "Gym" ? "gym" : "rides"
        ]
      : [];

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
              {t === "Recovery" && (
                <svg
                  aria-hidden="true"
                  width="17"
                  height="16"
                  viewBox="0 0 18 16"
                >
                  <path
                    d="M0 9h4l3-7 4 12 3-5h4"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === "Overview" ? (
        <Overview {...props} food={() => go("Food")} />
      ) : (
        <div className="career panel">
          {completed.length > 0 && (
            <details>
              <summary>Completed blocks this week ({completed.length})</summary>
              {completed.map((item) => (
                <p key={item.id}>
                  {shortDate(item.date)} · {item.title}
                </p>
              ))}
            </details>
          )}
          {tab === "Recovery" && <Recovery load={garmin} />}
          {tab === "Rides" && <Rides {...props} garminRides={garminRides} />}
          {tab === "Gym" && (
            <>
              {garminGym.length > 0 && (
                <details>
                  <summary>Synced gym sessions ({garminGym.length})</summary>
                  {[...garminGym].reverse().map((g) => {
                    const loggedHere = completed.some((c) => c.date === g.day);
                    return (
                      <p key={g.day}>
                        {shortDate(g.day)}
                        {g.minutes ? ` · ${Math.round(g.minutes)} min` : ""}
                        {g.count > 1 ? ` · ${g.count} sessions` : ""}
                        {loggedHere ? " · Logged in Deeksha" : ""}
                      </p>
                    );
                  })}
                </details>
              )}
              <Exercises {...props} category="Gym" />
            </>
          )}
          {tab === "Rehab" && <Rehab {...props} />}
          {tab === "Sleep" && <Sleep {...props} />}
          {tab === "Food" && <Food {...track} meals={meals} />}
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
