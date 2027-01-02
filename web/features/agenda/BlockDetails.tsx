import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { shortDate } from "../../shared/dates.ts";
import { period, useHistory } from "../../shared/history.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { Notes } from "../../ui/RecordForm.tsx";
import { RideForm, TargetForm } from "../health/RideForms.tsx";
import { SymptomForm } from "../health/SymptomForm.tsx";
import { logText, stateText } from "../health/sessions.ts";
import { symptomText } from "../health/symptoms.ts";
import { Recall } from "../learn/Recall.tsx";
import { practiceChanges } from "../learn/schedule.ts";
import { SessionForm } from "../learn/SessionForm.tsx";
import { planOf, plannedLink, unscheduled } from "../learn/sessions.ts";
import { AddToday } from "../planner/AddToday.tsx";
import { endTime } from "../planner/schedule.ts";
import { Attach } from "./Attach.tsx";
import { Plan } from "./BlockPlan.tsx";
import { blockArea, ridden } from "./purpose.ts";
import { Ride } from "./BlockRide.tsx";
import { WorkoutForm } from "./WorkoutForm.tsx";
import { DueCards, StudyTopic } from "./BlockTopics.tsx";
import { RoundPrep } from "./RoundPrep.tsx";
import { Run } from "./RoutineRun.tsx";
import { StepForm } from "./StepForm.tsx";
import type { Form, Opened } from "./opened.ts";
import { stepProgress } from "./routines.ts";
import { logOf, size } from "./steps.ts";
import { hasWorkout, shownDemo } from "./workout.ts";
import { useReducedMotion } from "../exercises/Demonstration.tsx";
import "../../ui/records.css";
import { MoreActions } from "../../ui/MoreActions.tsx";
import "./blockDetails.css";

export default function BlockDetails({
  opened,
  items,
  edit,
  toggle,
  change,
  addToday,
  remove,
  stop,
  go,
  close,
  ...track
}: Track & {
  opened: Opened;
  // Also the removed ones, so that a form in here outlives a removal elsewhere.
  items: Item[];
  // Without it, as in Learn, only study sessions are edited here.
  edit?: (item: Item) => void;
  toggle: (item: Item) => void;
  change: (item: Item, changes?: Rec[], after?: () => void) => void;
  addToday: (item: Item) => void;
  remove: (item: Item) => void;
  // Removes this block and every later one of its routine.
  stop: (item: Item) => void;
  go: (area: string) => void;
  close: () => void;
}) {
  const { records, busy, error, save } = track;
  const [recall, setRecall] = useState<Rec<"topic">>();
  const [step, setStep] = useState<PlanStep>();
  const [form, openForm] = useState<Form>();
  const [running, run] = useState(opened.kind === "block" && !!opened.run);
  const [paused, pause] = useState(false);
  const [arranging, arrange] = useState(false);
  const still = useReducedMotion();
  const item =
    opened.kind === "block" ? items.find((i) => i.id === opened.id) : undefined;
  const history = useHistory(item?.date ? period(["agenda"], item.date) : null);
  const round =
    opened.kind === "round"
      ? children(records, "round").find((r) => r.id === opened.id)
      : undefined;
  const plans = item
    ? children(records, "plan").filter((p) => p.body.entry === item.id)
    : [];
  const plan = plans.find(active);
  const linksOf = <K extends "study" | "prep">(kind: K) =>
    item
      ? children(records, kind).filter(
          (r) => !r.archived && r.body.entry === item.id,
        )
      : [];
  const unlink = (r: Rec, name: string) => (
    <button
      disabled={busy}
      aria-label={"Remove link: " + name}
      onClick={() => save([{ ...r, archived: true }])}
    >
      Remove link
    </button>
  );
  const when =
    item &&
    [
      item.date && shortDate(item.date),
      item.time &&
        item.time +
          (item.timing ? " – " + endTime(item.time, item.timing.minutes) : ""),
      item.area,
    ]
      .filter(Boolean)
      .join(" · ");
  function content() {
    if (recall)
      return (
        <Recall
          topic={recall}
          busy={busy}
          error={error}
          cancel={() => setRecall(undefined)}
          log={(patch) =>
            save(practiceChanges(recall, patch), () => setRecall(undefined))
          }
        />
      );
    if (step && plan && item)
      return (
        <StepForm
          {...track}
          plan={plan}
          blockDay={item.date}
          step={step}
          back={() => setStep(undefined)}
        />
      );
    if (form && item) {
      const back = () => openForm(undefined);
      if (form.name === "session")
        return (
          <SessionForm
            {...{ records, item, busy, error }}
            put={([next], changes, after) => change(next, changes, after)}
            done={back}
            cancel={back}
          />
        );
      const shared = { ...track, entry: item, done: back, cancel: back };
      return form.name === "ride" ? (
        <RideForm {...shared} record={form.record} />
      ) : form.name === "target" ? (
        <TargetForm {...shared} record={form.record} />
      ) : form.name === "workout" ? (
        <WorkoutForm {...track} item={item} plan={plan} back={back} />
      ) : (
        <SymptomForm {...shared} />
      );
    }
    const going = running && plan && item;
    // By another device, while this was open. A form keeps what is typed, also
    // the one of a running routine, but nothing else can change the block until
    // it is back.
    const gone = item?.removed && (
      <>
        {error && !going && <p role="alert">{error}</p>}
        <p>This block was removed.</p>
        <div className="actions">
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              const { removed: _, ...back } = item;
              change(back);
            }}
          >
            Restore
          </button>
        </div>
      </>
    );
    if (going)
      return (
        <>
          {gone}
          <Run
            {...track}
            plan={plan}
            item={item}
            toggle={toggle}
            symptom={() => openForm({ name: "symptom" })}
            back={() => run(false)}
          />
        </>
      );
    if (gone) return gone;
    const left = plan?.body.steps.filter((s) =>
      [undefined, "Pending"].includes(logOf(records, plan, s.key)?.body.state),
    ).length;
    const total = plan?.body.steps.length || 1;
    const moving =
      !still && plan?.body.steps.some((s) => shownDemo(plan, s, records));
    const ready = !!left && item?.status === "Pending";
    const ride =
      item &&
      (ridden(item) ||
        records.some(
          (r) =>
            active(r) &&
            (r.kind === "ride" || r.kind === "rideTarget") &&
            r.body.entry === item.id,
        ));
    const session = item && plannedLink(records, item.id);
    const studyPlan = item && planOf(records, item.id);
    const symptoms = children(records, "symptom").filter(
      (r) => item && active(r) && r.body.entry === item.id,
    );
    return (
      <>
        {error && <p role="alert">{error}</p>}
        {item && (
          <>
            <div className="blockActions">
              {ready && (
                <button className="primary" onClick={() => run(true)}>
                  {left === plan!.body.steps.length
                    ? "Start routine"
                    : "Continue routine"}
                </button>
              )}
              <button
                className={ready ? undefined : "primary"}
                disabled={busy}
                onClick={() => toggle(item)}
              >
                {item.status === "Done"
                  ? "Mark block pending"
                  : "Mark block done"}
              </button>
              {session || !edit ? (
                <button onClick={() => openForm({ name: "session" })}>
                  Edit session
                </button>
              ) : (
                <button onClick={() => edit(item)}>Edit block</button>
              )}
              <AddToday item={item} busy={busy} add={addToday} />
            </div>
            <MoreActions>
              {session && item.date && item.status === "Pending" && (
                <button
                  disabled={busy}
                  onClick={() => change(unscheduled(item))}
                >
                  Unschedule
                </button>
              )}
              {blockArea(item) === "Health" && !ridden(item) && (
                <button onClick={() => openForm({ name: "symptom" })}>
                  Log symptom
                </button>
              )}
              {plan && hasWorkout(item, plan) && (
                <button onClick={() => openForm({ name: "workout" })}>
                  Edit workout
                </button>
              )}
              {plan && plan.body.steps.length > 1 && (
                <button onClick={() => arrange(!arranging)}>
                  {arranging ? "Finish reordering" : "Reorder exercises"}
                </button>
              )}
              {moving && (
                <button onClick={() => pause(!paused)}>
                  {paused ? "Play" : "Pause"} animations
                </button>
              )}
              {item.status !== "Done" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    change({
                      ...item,
                      status: item.status === "Skipped" ? "Pending" : "Skipped",
                    })
                  }
                >
                  {item.status === "Skipped" ? "Undo skip" : "Skip"}
                </button>
              )}
              {plan && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Detach this routine? Logged exercises stay in history.",
                      )
                    )
                      save([{ ...plan, archived: true }]);
                  }}
                >
                  Detach routine
                </button>
              )}
              <button
                className="away"
                disabled={busy}
                onClick={() => remove(item)}
              >
                Remove
              </button>
              {item.kind === "routine" && (
                <button
                  className="away"
                  disabled={busy}
                  onClick={() => stop(item)}
                >
                  Remove this and later ones
                </button>
              )}
            </MoreActions>
            <p className="blockState">
              {item.status}
              {plan && " · " + stepProgress(records).get(item.id)}
            </p>
            {!!plan?.body.steps.length && (
              <div className="blockBar" aria-hidden="true">
                <i style={{ width: 100 * (1 - left! / total) + "%" }} />
              </div>
            )}
            <Notes
              items={[
                ["Study plan", studyPlan?.body.title ?? ""],
                [session ? "Objective" : "Notes", item.note],
                [
                  "Questions, exercises or resources",
                  session?.body.material ?? "",
                ],
              ]}
            />
          </>
        )}
        {ride && (
          <Ride
            item={item}
            records={records}
            open={openForm}
            busy={busy}
            save={save}
          />
        )}
        {plan && item && (
          <Plan
            {...track}
            {...{ plan, paused, arranging }}
            name={item.title}
            day={item.date}
            log={setStep}
          />
        )}
        {symptoms.length > 0 && (
          <section aria-label="Symptoms">
            <h3>Symptoms</h3>
            {symptoms.map((r) => (
              <p key={r.id}>{symptomText(r.body)}</p>
            ))}
          </section>
        )}
        {linksOf("prep").map((r) => {
          const target = children(records, "round").find(
            (x) => x.id === r.parent,
          );
          return (
            target && (
              <div key={r.id}>
                <RoundPrep round={target} records={records} />
                {unlink(r, target.body.title)}
              </div>
            )
          );
        })}
        {linksOf("study").map((r) => {
          const target = children(records, "topic").find(
            (x) => x.id === r.parent,
          );
          return (
            target && (
              <div key={r.id}>
                <StudyTopic topic={target} recall={() => setRecall(target)} />
                {unlink(r, target.body.title)}
              </div>
            )
          );
        })}
        {round && (
          <>
            <RoundPrep round={round} records={records} />
            <button onClick={() => go("Career")}>Open Career</button>
          </>
        )}
        {(opened.kind === "recalls" ||
          (item && blockArea(item) === "Learn")) && (
          <DueCards records={records} open={setRecall} />
        )}
        {item && (
          <Attach
            {...track}
            item={item}
            create={() => openForm({ name: "workout" })}
          />
        )}
        {plans.some((p) => !active(p)) && (
          <details>
            <summary>
              Earlier plans ({plans.filter((p) => !active(p)).length})
            </summary>
            {plans
              .filter((p) => !active(p))
              .map((p) => (
                <div key={p.id}>
                  <b>{p.body.title}</b>
                  <ul className="earlier">
                    {p.body.steps.map((s) => {
                      const entry = logOf(records, p, s.key)?.body;
                      return (
                        <li key={s.key}>
                          {[
                            s.title,
                            size(s),
                            entry?.state === "Done"
                              ? "Done"
                              : stateText(entry?.state) || "Pending",
                            entry && logText(entry),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
          </details>
        )}
      </>
    );
  }
  if (opened.kind !== "recalls" && !item && !round) return null;
  return (
    <div className="career">
      <Drawer
        title={
          recall
            ? "Recall"
            : (item?.title ?? (round ? "Interview" : "Recalls due"))
        }
        subtitle={when ?? (round ? "Career" : "Learn")}
        onClose={close}
      >
        <Loaded {...history}>{content()}</Loaded>
      </Drawer>
    </div>
  );
}
