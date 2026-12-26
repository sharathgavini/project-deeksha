import { useEffect, useState } from "react";
import { day, endTime, type Item } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Field } from "./ui/Controls";
import { DemoIcon, DemoLink, useReducedMotion } from "./ui/Demonstration";
import { preview } from "./ui/StepIcon";
import {
  Long,
  Notes,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
  shortDate,
} from "./ui/Records";
import {
  RestTimer,
  RideForm,
  SetFields,
  SymptomForm,
  TargetForm,
  setRows,
  setsFrom,
} from "./TrainingForms";
import {
  againstTarget,
  isExercise,
  lastSession,
  logText,
  rideText,
  stateText,
  symptomText,
} from "./training";
import { Recall, dueTopics, practiceChanges } from "./Recall";
import {
  active,
  appointments,
  children,
  planFrom,
  progressStates,
  starts,
  stepProgress,
  timeIssue,
  type Bodies,
  type PlanStep,
  type Rec,
  type SetLog,
  type Track,
} from "./track";
import "./career.css";

const logOf = (records: Rec[], plan: Rec<"plan">, key: string) =>
  children(records, "progress", plan.id).find((r) => r.body.step === key);
const progress = (
  plan: Rec<"plan">,
  step: string,
  body: Partial<Bodies["progress"]>,
): Rec<"progress"> => ({
  kind: "progress",
  id: plan.id + "-" + step,
  parent: plan.id,
  archived: false,
  body: { step, state: "Pending", actual: "", note: "", day: day(), ...body },
});
const size = (s: PlanStep) =>
  [s.amount, s.minutes && s.minutes + " min", s.equipment]
    .filter(Boolean)
    .join(" · ");

function Plan({
  plan,
  log,
  records,
  media,
  busy,
  save,
}: Track & { plan: Rec<"plan">; log: (step: PlanStep) => void }) {
  const { title, objective, steps, day: saved } = plan.body;
  const [paused, pause] = useState(false);
  const moving = !useReducedMotion() && steps.some((s) => s.demo);
  return (
    <section aria-label="Plan">
      <h3>{title}</h3>
      {objective && <p>{objective}</p>}
      {moving && (
        <div className="actions">
          <button onClick={() => pause(!paused)}>
            {paused ? "Play" : "Pause"} animations
          </button>
        </div>
      )}
      <ol className="steps">
        {steps.map((step) => {
          const entry = logOf(records, plan, step.key)?.body;
          const done = entry?.state === "Done";
          return (
            <li key={step.key}>
              <button
                className="toggle"
                aria-label={"Step done: " + step.title}
                aria-pressed={done}
                aria-disabled={busy}
                onClick={() =>
                  !busy &&
                  save([
                    progress(plan, step.key, {
                      ...entry,
                      state: done ? "Pending" : "Done",
                      day: day(),
                    }),
                  ])
                }
              >
                <span>{done ? "✓" : ""}</span>
              </button>
              <div>
                <b>{step.title}</b>
                {size(step) && <small>{size(step)}</small>}
                {step.instructions && (
                  <p className="note">{step.instructions}</p>
                )}
                {entry && (stateText(entry.state) || logText(entry)) && (
                  <p className="logged">
                    {[stateText(entry.state), logText(entry)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {entry?.note && <p className="note">{entry.note}</p>}
                <div className="actions">
                  <button
                    aria-label={"Log step: " + step.title}
                    onClick={() => log(step)}
                  >
                    Log
                  </button>
                  {step.link && (
                    <a href={step.link} target="_blank" rel="noreferrer">
                      Open resource
                    </a>
                  )}
                </div>
              </div>
              <DemoLink
                title={step.title}
                demo={step.demo}
                media={media}
                paused={paused}
              />
            </li>
          );
        })}
      </ol>
      <small>
        {saved ? "Saved for " + shortDate(saved) + ". " : ""}
        Later edits to the routine do not change this plan.
      </small>
    </section>
  );
}

function StepForm({
  plan,
  step,
  records,
  busy,
  error,
  save,
  back,
  next,
}: Track & {
  plan: Rec<"plan">;
  step: PlanStep;
  back: () => void;
  // Set while a routine is running, and called once the step is saved.
  next?: () => void;
}) {
  const entry = logOf(records, plan, step.key)?.body;
  const exercise = isExercise(records, step);
  const [date, setDate] = useState(entry?.day ?? day());
  const last = exercise ? lastSession(records, plan, step, date) : undefined;
  const [rows, setSets] = useState(() => setRows(entry?.sets, step.amount));
  const [picked, setUnit] = useState<SetLog["unit"] | undefined>(
    entry?.sets?.[0]?.unit,
  );
  const unit = picked ?? last?.body.sets?.[0]?.unit ?? "kg";
  const state =
    entry && (!next || entry.state !== "Pending")
      ? entry.state
      : next
        ? "Done"
        : "Partial";
  return (
    <RecordForm
      title={"Log " + step.title}
      heading={!next}
      action={next ? "Save and continue" : "Save"}
      extra={
        next && (
          <button name="skip" value="1" formNoValidate disabled={busy}>
            Skip step
          </button>
        )
      }
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) =>
        save(
          [
            progress(
              plan,
              step.key,
              // Skipping leaves out what was typed but keeps an earlier log.
              v("skip")
                ? { ...entry, state: "Skipped", day: day() }
                : {
                    ...entry,
                    state: v("state") as Bodies["progress"]["state"],
                    actual: v("actual"),
                    note: v("note"),
                    day: v("day"),
                    ...(exercise && {
                      sets: setsFrom(rows, unit),
                      discomfort: numberOrNull(v("discomfort")),
                    }),
                  },
            ),
          ],
          next ?? back,
        )
      }
    >
      <Pick label="State" name="state" value={state} options={progressStates} />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={entry?.day ?? day()}
        onChange={(e) => setDate(e.target.value)}
        required
      />
      {exercise && (
        <SetFields
          rows={rows}
          change={(next) => {
            setSets(next);
            // A new date never changes the unit of what is typed.
            setUnit(unit);
          }}
          unit={unit}
          pickUnit={setUnit}
          amount={step.amount}
          last={last?.body}
          discomfort={entry?.discomfort}
        />
      )}
      <Text
        label={"Actual" + (size(step) ? " (planned " + size(step) + ")" : "")}
        name="actual"
        value={entry?.actual}
      />
      <Long label="Note" name="note" value={entry?.note} />
    </RecordForm>
  );
}

// One step at a time. Each is saved as it is logged, so leaving halfway keeps
// what is done. The block itself is only completed by its own button.
function Run({
  plan,
  item,
  toggle,
  symptom,
  back,
  ...track
}: Track & {
  plan: Rec<"plan">;
  item: Item;
  toggle: (item: Item) => void;
  symptom: () => void;
  back: () => void;
}) {
  const { records, media, busy, error } = track;
  const { steps } = plan.body;
  const stateOf = (s: PlanStep) => logOf(records, plan, s.key)?.body.state;
  const [at, go] = useState(() => {
    const first = steps.findIndex((s) =>
      [undefined, "Pending"].includes(stateOf(s)),
    );
    return first < 0 ? steps.length : first;
  });
  const [playing, play] = useState(true);
  const [round, replay] = useState(0);
  const still = useReducedMotion();
  // After the form took the focus, show the step from its start.
  useEffect(() => {
    document.querySelector(".drawer[open]")?.scrollTo(0, 0);
  }, [at]);
  const step = steps[at];
  const count = (state: string) =>
    steps.filter((s) => stateOf(s) === state).length;
  if (!step)
    return (
      <section aria-label="Routine finished">
        <h3>End of {plan.body.title}</h3>
        <p role="status">
          {count("Done")} of {steps.length} steps done
          {count("Partial") > 0 && `, ${count("Partial")} partly done`}
          {count("Skipped") > 0 && `, ${count("Skipped")} skipped`}.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {item.status === "Pending" && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                toggle(item);
                back();
              }}
            >
              Mark block done
            </button>
          )}
          <button onClick={symptom}>Log symptom</button>
          <button onClick={() => go(steps.length - 1)}>Previous step</button>
          <button onClick={back}>Back to details</button>
        </div>
      </section>
    );
  const demo = step.demo;
  const shown =
    demo?.startsWith("move:") || media.some((m) => "file:" + m.id === demo);
  return (
    <section aria-label="Routine">
      <div className="runHead">
        <small>
          Step {at + 1} of {steps.length}
        </small>
        <button disabled={!at} onClick={() => go(at - 1)}>
          Previous step
        </button>
      </div>
      <h3>{step.title}</h3>
      {size(step) && <p>Planned: {size(step)}</p>}
      {demo && shown ? (
        <div className="runStage">
          <DemoIcon
            key={demo + round}
            demo={demo}
            media={media}
            fit={preview}
            state={playing ? "playing" : "paused"}
          />
          {!still && (
            <button
              onClick={() => {
                if (!playing) replay(round + 1);
                play(!playing);
              }}
            >
              {playing ? "Pause demonstration" : "Replay demonstration"}
            </button>
          )}
        </div>
      ) : (
        isExercise(records, step) && (
          <p>No demonstration. Follow the written instructions.</p>
        )
      )}
      {step.instructions && <p className="note">{step.instructions}</p>}
      {step.link && (
        <p>
          <a href={step.link} target="_blank" rel="noreferrer">
            Open resource
          </a>
        </p>
      )}
      {isExercise(records, step) && <RestTimer />}
      <StepForm
        key={step.key}
        {...track}
        plan={plan}
        step={step}
        back={back}
        next={() => go(at + 1)}
      />
    </section>
  );
}

const ridden = (item: Item) =>
  item.area === "Health" &&
  /\b(rid(e|es|ing)|cycl\w*|bike)\b/i.test(item.title);
function Ride({
  item,
  records,
  open,
}: {
  item: Item;
  records: Rec[];
  open: (form: Form) => void;
}) {
  const target = children(records, "rideTarget").find(
    (r) => active(r) && r.body.entry === item.id,
  );
  const rides = children(records, "ride").filter(
    (r) => active(r) && r.body.entry === item.id,
  );
  return (
    <section aria-label="Ride">
      <h3>Ride</h3>
      <p>Target: {target ? rideText(target.body) : "Not set"}</p>
      {target?.body.note && <p className="note">{target.body.note}</p>}
      {!rides.length && <p>Ridden: Not logged</p>}
      {rides.map((r) => {
        const change = target && againstTarget(r.body, target.body);
        return (
          <div key={r.id}>
            <p className="logged">Ridden: {rideText(r.body)}</p>
            {change && <p>Against target: {change}</p>}
            {r.body.note && <p className="note">{r.body.note}</p>}
          </div>
        );
      })}
      <div className="actions">
        <button onClick={() => open({ name: "ride" })}>
          {rides.length ? "Log another ride" : "Log ride"}
        </button>
        {rides.map((r) => (
          <button key={r.id} onClick={() => open({ name: "ride", record: r })}>
            Edit ride
          </button>
        ))}
        <button onClick={() => open({ name: "target", record: target })}>
          {target ? "Change target" : "Set target"}
        </button>
      </div>
    </section>
  );
}
type Form =
  | { name: "ride"; record?: Rec<"ride"> }
  | { name: "target"; record?: Rec<"rideTarget"> }
  | { name: "symptom" };

function RoundPrep({
  round,
  records,
}: {
  round: Rec<"round">;
  records: Rec[];
}) {
  const application = children(records, "application").find(
    (a) => a.id === round.parent,
  );
  const posting = children(records, "posting").find(
    (p) => p.id === application?.parent,
  );
  const job = posting?.body;
  const b = round.body;
  const status = [round, application, posting].every((r) => r && active(r))
    ? b.outcome
    : "Archived";
  return (
    <section aria-label={"Interview: " + b.title}>
      <h3>{b.title}</h3>
      {status !== "Scheduled" && (
        <p>
          <b>{status}</b>
        </p>
      )}
      <p>
        {timeIssue(round) ||
          new Date(starts(round)).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          }) +
            " IST · " +
            b.minutes +
            " min"}
        <br />
        {[job?.role, job?.company, b.interviewer].filter(Boolean).join(" · ")}
      </p>
      <Notes
        items={[
          ["Prepare", b.prep || "No preparation notes yet."],
          ["Skill gaps", job?.gaps ?? ""],
          ["Questions", b.questions],
        ]}
      />
      {b.link && status === "Scheduled" && (
        <p>
          <a href={b.link} target="_blank" rel="noreferrer">
            Join interview
          </a>
        </p>
      )}
    </section>
  );
}

function StudyTopic({
  topic,
  recall,
}: {
  topic: Rec<"topic">;
  recall: () => void;
}) {
  const b = topic.body;
  return (
    <section aria-label={"Topic: " + b.title}>
      <h3>{b.title}</h3>
      <p>
        {[b.subject, b.minutes && b.minutes + " min planned"]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <Notes
        items={[
          ["Goodnotes", b.notebook],
          ["Practical exercise", b.exercise ?? ""],
          ["Mistakes", b.mistakes],
        ]}
      />
      <div className="actions">
        <button aria-label={"Start recall: " + b.title} onClick={recall}>
          Start recall
        </button>
        {b.link && (
          <a href={b.link} target="_blank" rel="noreferrer">
            Open problem
          </a>
        )}
      </div>
    </section>
  );
}

function DueCards({
  records,
  open,
}: {
  records: Rec[];
  open: (topic: Rec<"topic">) => void;
}) {
  const due = dueTopics(records);
  return (
    <section aria-label="Recalls due">
      <h3>Recalls due</h3>
      {!due.length && <p>Nothing due today.</p>}
      {due.map((t) => (
        <button className="card" key={t.id} onClick={() => open(t)}>
          {t.body.cue || t.body.title}
          <small>{t.body.subject}</small>
        </button>
      ))}
    </section>
  );
}

function Attach({ item, records, busy, save }: Track & { item: Item }) {
  const [routine, pickRoutine] = useState("");
  const [link, pickLink] = useState("");
  const plan = children(records, "plan").find(
    (p) => active(p) && p.body.entry === item.id,
  );
  // Offered up front only while the block has nothing attached.
  const [fresh] = useState(
    () =>
      !plan &&
      ![...children(records, "study"), ...children(records, "prep")].some(
        (r) => !r.archived && r.body.entry === item.id,
      ),
  );
  const routines = children(records, "routine")
    .filter(active)
    .sort(
      (a, b) =>
        Number(b.body.area === item.area) - Number(a.body.area === item.area),
    );
  const linked = (kind: "study" | "prep", parent: string) =>
    children(records, kind, parent).find((r) => r.body.entry === item.id);
  const free = (kind: "study" | "prep") => (r: Rec) =>
    active(r) && !(linked(kind, r.id)?.archived === false);
  const topics = children(records, "topic").filter(free("study"));
  const rounds = appointments(records)
    .map((a) => a.round)
    .filter(free("prep"));
  return (
    <details open={fresh}>
      <summary>{plan ? "Change plan or links" : "Add a plan or link"}</summary>
      <div className="attach">
        {routines.length ? (
          <>
            <Field label="Routine">
              <select
                value={routine}
                onChange={(e) => pickRoutine(e.target.value)}
              >
                <option value="">Choose</option>
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.body.title}
                  </option>
                ))}
              </select>
            </Field>
            <button
              disabled={busy || !routine}
              onClick={() => {
                const source = routines.find((r) => r.id === routine)!;
                save(
                  [
                    // The replaced plan and its log stay on record.
                    ...(plan ? [{ ...plan, archived: true }] : []),
                    planFrom(source, records, item),
                  ],
                  () => pickRoutine(""),
                );
              }}
            >
              {plan ? "Replace plan" : "Attach routine"}
            </button>
          </>
        ) : (
          <p>Build a routine under Planner, then attach it here.</p>
        )}
        {(topics.length > 0 || rounds.length > 0) && (
          <>
            <Field label="Topic or interview">
              <select value={link} onChange={(e) => pickLink(e.target.value)}>
                <option value="">Choose</option>
                {topics.length > 0 && (
                  <optgroup label="Learn">
                    {topics.map((t) => (
                      <option key={t.id} value={"study/" + t.id}>
                        {t.body.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                {rounds.length > 0 && (
                  <optgroup label="Career">
                    {rounds.map((r) => (
                      <option key={r.id} value={"prep/" + r.id}>
                        {r.body.title} · {shortDate(r.body.day)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </Field>
            <button
              disabled={busy || !link}
              onClick={() => {
                const [kind, parent] = link.split("/") as [
                  "study" | "prep",
                  string,
                ];
                const old = linked(kind, parent);
                save(
                  [
                    old
                      ? { ...old, archived: false }
                      : {
                          kind,
                          id: crypto.randomUUID(),
                          parent,
                          archived: false,
                          body: { entry: item.id },
                        },
                  ],
                  () => pickLink(""),
                );
              }}
            >
              Link
            </button>
          </>
        )}
      </div>
    </details>
  );
}

// Opened from Today or Planner for a block, an interview or today's recalls.
export type Opened =
  // `run` starts its routine straight away.
  | { kind: "block"; id: string; run?: boolean }
  | { kind: "round"; id: string }
  | { kind: "recalls" };
export default function BlockDetails({
  opened,
  items,
  edit,
  toggle,
  go,
  close,
  ...track
}: Track & {
  opened: Opened;
  items: Item[];
  edit: (item: Item) => void;
  toggle: (item: Item) => void;
  go: (area: string) => void;
  close: () => void;
}) {
  const { records, busy, error, save } = track;
  const [recall, setRecall] = useState<Rec<"topic">>();
  const [step, setStep] = useState<PlanStep>();
  const [form, openForm] = useState<Form>();
  const [running, run] = useState(opened.kind === "block" && !!opened.run);
  const item =
    opened.kind === "block" ? items.find((i) => i.id === opened.id) : undefined;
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
    if (step && plan)
      return (
        <StepForm
          {...track}
          plan={plan}
          step={step}
          back={() => setStep(undefined)}
        />
      );
    if (form && item) {
      const back = () => openForm(undefined);
      const shared = { ...track, entry: item, done: back, cancel: back };
      return form.name === "ride" ? (
        <RideForm {...shared} record={form.record} />
      ) : form.name === "target" ? (
        <TargetForm {...shared} record={form.record} />
      ) : (
        <SymptomForm {...shared} />
      );
    }
    if (running && plan && item)
      return (
        <Run
          {...track}
          plan={plan}
          item={item}
          toggle={toggle}
          symptom={() => openForm({ name: "symptom" })}
          back={() => run(false)}
        />
      );
    const left = plan?.body.steps.filter((s) =>
      [undefined, "Pending"].includes(logOf(records, plan, s.key)?.body.state),
    ).length;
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
    const symptoms = children(records, "symptom").filter(
      (r) => item && active(r) && r.body.entry === item.id,
    );
    return (
      <>
        {error && <p role="alert">{error}</p>}
        {item && (
          <>
            <div className="actions">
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
              <button onClick={() => edit(item)}>Edit block</button>
            </div>
            <p>
              {item.status}
              {plan && " · " + stepProgress(records).get(item.id)}
            </p>
            <Notes items={[["Notes", item.note]]} />
          </>
        )}
        {ride && <Ride item={item} records={records} open={openForm} />}
        {plan && <Plan {...track} plan={plan} log={setStep} />}
        {symptoms.length > 0 && (
          <section aria-label="Symptoms">
            <h3>Symptoms</h3>
            {symptoms.map((r) => (
              <p key={r.id}>{symptomText(r.body)}</p>
            ))}
          </section>
        )}
        {item?.area === "Health" && (
          <div className="actions">
            <button onClick={() => openForm({ name: "symptom" })}>
              Log symptom
            </button>
            {!ride && (
              <button onClick={() => openForm({ name: "target" })}>
                Add ride target
              </button>
            )}
          </div>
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
        {(opened.kind === "recalls" || item?.area === "Learn") && (
          <DueCards records={records} open={setRecall} />
        )}
        {item && <Attach {...track} item={item} />}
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
        {content()}
      </Drawer>
    </div>
  );
}
