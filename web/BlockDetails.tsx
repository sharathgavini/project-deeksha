import { useState } from "react";
import { day, endTime, type Item } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Field } from "./ui/Controls";
import { DemoLink, useReducedMotion } from "./ui/Demonstration";
import { Long, Notes, Pick, RecordForm, Text, shortDate } from "./ui/Records";
import { Recall, dueTopics, newLog } from "./Recall";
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
  [s.amount, s.minutes && s.minutes + " min"].filter(Boolean).join(" · ");
const stateText = (state?: string) =>
  state === "Partial" ? "Partly done" : state === "Skipped" ? "Skipped" : "";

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
                {entry && (stateText(entry.state) || entry.actual) && (
                  <p className="logged">
                    {[stateText(entry.state), entry.actual]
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
}: Track & { plan: Rec<"plan">; step: PlanStep; back: () => void }) {
  const entry = logOf(records, plan, step.key)?.body;
  return (
    <RecordForm
      title={"Log " + step.title}
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) =>
        save(
          [
            progress(plan, step.key, {
              state: v("state") as Bodies["progress"]["state"],
              actual: v("actual"),
              note: v("note"),
              day: v("day"),
            }),
          ],
          back,
        )
      }
    >
      <Pick
        label="State"
        name="state"
        value={entry?.state ?? "Partial"}
        options={progressStates}
      />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={entry?.day ?? day()}
        required
      />
      <Text
        label={"Actual" + (size(step) ? " (planned " + size(step) + ")" : "")}
        name="actual"
        value={entry?.actual}
      />
      <Long label="Note" name="note" value={entry?.note} />
    </RecordForm>
  );
}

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
  | { kind: "block"; id: string }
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
            save([newLog(recall.id, patch)], () => setRecall(undefined))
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
    return (
      <>
        {error && <p role="alert">{error}</p>}
        {item && (
          <>
            <div className="actions">
              <button
                className="primary"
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
        {plan && <Plan {...track} plan={plan} log={setStep} />}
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
                            entry?.actual,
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
