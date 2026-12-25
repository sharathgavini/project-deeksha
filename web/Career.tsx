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
  type Values,
} from "./ui/Records";
import { Field } from "./ui/Controls";
import { TopicForm } from "./TopicForm";
import {
  active,
  calendar,
  canonicalUrl,
  channels,
  children,
  folds,
  instants,
  outcomes,
  previewJobs,
  stageOf,
  stages,
  roundOrder,
  settled,
  starts,
  timeIssue,
  type Bodies,
  type JobRow,
  type Offer,
  type Rec,
  type Track,
} from "./track";
import "./career.css";

type View =
  | { name: "details" }
  | { name: "posting" }
  | { name: "application"; edit?: Rec<"application"> }
  | { name: "stage"; edit?: Rec<"stage"> }
  | { name: "round"; edit?: Rec<"round"> }
  | { name: "mistake"; round: Rec<"round"> };

const required = { required: true, pattern: ".*\\S.*" };
const link = { type: "url", pattern: "https?://.+", maxLength: 2000 };
const money = (offer: Offer, value: number | null) =>
  value === null
    ? "Not given"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: offer.currency,
        maximumFractionDigits: 0,
      }).format(value);
const indiaClock = (at: number) =>
  new Date(at).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
const clock = (r: Rec<"round">) => indiaClock(starts(r));
const indiaDay = (r: Rec<"round">) =>
  new Date(starts(r) + 19800000).toISOString().slice(0, 10);
const ends = (r: Rec<"round">) => starts(r) + r.body.minutes * 60000;
const upcoming = (r: Rec<"round">) =>
  active(r) &&
  r.body.outcome === "Scheduled" &&
  settled(r.body) &&
  ends(r) > Date.now();
function when(r: Rec<"round">) {
  const b = r.body;
  if (!settled(b))
    return shortDate(b.day) + " · " + b.time + " " + b.zone + " · Check time";
  const local = indiaDay(r) === b.day && clock(r) === b.time;
  return (
    shortDate(b.day) +
    " · " +
    (b.fold ? b.fold.toLowerCase() + " " : "") +
    b.time +
    (local
      ? " IST"
      : " " +
        b.zone +
        " (" +
        shortDate(indiaDay(r)) +
        ", " +
        clock(r) +
        " IST)") +
    " · " +
    b.minutes +
    " min"
  );
}

function postingBody(v: Values): Bodies["posting"] {
  const url = v("url");
  return {
    role: v("role"),
    company: v("company"),
    city: v("city"),
    work: v("work"),
    pay: v("pay"),
    source: v("source"),
    provider: v("provider").toLowerCase(),
    externalId: v("externalId"),
    url,
    canonical: canonicalUrl(url),
    description: v("description"),
    gaps: v("gaps"),
    notes: v("notes"),
  };
}
function PostingForm({
  posting,
  busy,
  error,
  save,
  done,
  cancel,
}: Track & {
  posting?: Rec<"posting">;
  done: (id: string) => void;
  cancel: () => void;
}) {
  const b = posting?.body;
  return (
    <RecordForm
      title={posting ? "Edit job" : "Add job"}
      heading={!!posting}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const id = posting?.id ?? crypto.randomUUID();
        save(
          [
            {
              kind: "posting",
              id,
              parent: null,
              archived: posting?.archived ?? false,
              body: postingBody(v),
            },
          ],
          () => done(id),
        );
      }}
    >
      <Text label="Role" name="role" value={b?.role} {...required} />
      <Text label="Company" name="company" value={b?.company} {...required} />
      <Text label="City" name="city" value={b?.city} />
      <Text label="Work arrangement" name="work" value={b?.work} />
      <Text label="Compensation" name="pay" value={b?.pay} />
      <Text label="Source" name="source" value={b?.source} />
      <Text label="Job link" name="url" value={b?.url} {...link} />
      <Text label="Job site" name="provider" value={b?.provider} />
      <Text
        label="Job ID on that site"
        name="externalId"
        value={b?.externalId}
      />
      <Long label="Job description" name="description" value={b?.description} />
      <Long label="Skill gaps" name="gaps" value={b?.gaps} />
      <Long label="Match notes" name="notes" value={b?.notes} />
    </RecordForm>
  );
}

const offerFields = [
  ["base", "Base per year"],
  ["bonus", "Bonus per year"],
  ["equity", "Equity per year"],
  ["joining", "Joining bonus"],
] as const;
function ApplicationForm({
  posting,
  edit,
  busy,
  error,
  save,
  done,
  cancel,
}: Track & {
  posting: string;
  edit?: Rec<"application">;
  done: (id: string) => void;
  cancel: () => void;
}) {
  const b = edit?.body;
  return (
    <RecordForm
      title={edit ? "Edit application" : "New application"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const id = edit?.id ?? crypto.randomUUID();
        const amounts = offerFields.map(([key]) => numberOrNull(v(key)));
        const [base, bonus, equity, joining] = amounts;
        const benefits = v("benefits");
        const changes: Rec[] = [
          {
            kind: "application",
            id,
            parent: posting,
            archived: edit?.archived ?? false,
            body: {
              channel: v("channel") as (typeof channels)[number],
              cv: v("cv"),
              referral: v("referral"),
              contact: v("contact"),
              step: v("step"),
              followUp: v("followUp"),
              offer:
                benefits || amounts.some((n) => n !== null)
                  ? {
                      currency: v("currency").toUpperCase(),
                      base,
                      bonus,
                      equity,
                      joining,
                      benefits,
                    }
                  : null,
            },
          },
        ];
        if (!edit)
          changes.push({
            kind: "stage",
            id: crypto.randomUUID(),
            parent: id,
            archived: false,
            body: {
              stage: v("stage") as (typeof stages)[number],
              day: v("day"),
              note: "",
            },
          });
        save(changes, () => done(id));
      }}
    >
      <Pick
        label="Channel"
        name="channel"
        value={b?.channel}
        options={channels}
      />
      <Text label="CV version" name="cv" value={b?.cv} />
      {!edit && (
        <>
          <Pick label="Stage" name="stage" value="Applied" options={stages} />
          <Text
            label="Stage date"
            name="day"
            type="date"
            max="9999-12-25"
            value={day()}
            required
          />
        </>
      )}
      <Text label="Referred by" name="referral" value={b?.referral} />
      <Text label="Contact" name="contact" value={b?.contact} />
      <Text label="Next step" name="step" value={b?.step} />
      <Text
        label="Follow up on"
        name="followUp"
        type="date"
        max="9999-12-25"
        value={b?.followUp}
      />
      <details open={!!b?.offer}>
        <summary>Offer</summary>
        <div className="fields">
          <Text
            label="Currency"
            name="currency"
            value={b?.offer?.currency ?? "INR"}
            required
            pattern="[A-Za-z]{3}"
            maxLength={3}
          />
          {offerFields.map(([key, label]) => (
            <Text
              key={key}
              label={label}
              name={key}
              type="number"
              min="0"
              max="1000000000000"
              step="any"
              value={b?.offer?.[key]}
            />
          ))}
          <Long label="Benefits" name="benefits" value={b?.offer?.benefits} />
        </div>
      </details>
    </RecordForm>
  );
}

function RoundForm({
  application,
  edit,
  busy,
  error,
  save,
  back,
}: Track & {
  application: string;
  edit?: Rec<"round">;
  back: () => void;
}) {
  const b = edit?.body;
  type Repeated = { key: string; time: string; moments: number[] };
  const saved: Repeated | undefined = b?.fold && {
    key: [b.day, b.time, b.zone].join(" "),
    time: b.time,
    moments: instants(b.day, b.time, b.zone),
  };
  // Set once the entered time turns out to happen twice.
  const [repeated, setRepeated] = useState(saved);
  return (
    <RecordForm
      title={edit ? "Edit round" : "New round"}
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) => {
        const zone = v("zone");
        try {
          new Intl.DateTimeFormat("en", { timeZone: zone });
        } catch {
          throw Error("Enter a time zone such as Asia/Kolkata.");
        }
        const moments = instants(v("day"), v("time"), zone);
        const fold = folds.find((f) => f === v("fold"));
        const key = [v("day"), v("time"), zone].join(" ");
        if (moments.length === 2 && (!fold || repeated?.key !== key)) {
          setRepeated({ key, time: v("time"), moments });
          throw Error(
            `Clocks go back that day, so ${v("time")} happens twice in ${zone}. Choose which one.`,
          );
        }
        if (!moments.length)
          throw Error(
            `Clocks change that day, so ${v("time")} does not exist in ${zone}. Check the interview time.`,
          );
        save(
          [
            {
              kind: "round",
              id: edit?.id ?? crypto.randomUUID(),
              parent: application,
              archived: edit?.archived ?? false,
              body: {
                title: v("title"),
                day: v("day"),
                time: v("time"),
                zone,
                ...(moments.length === 2 && { fold }),
                minutes: Number(v("minutes")),
                link: v("link"),
                interviewer: v("interviewer"),
                prep: v("prep"),
                outcome: v("outcome") as (typeof outcomes)[number],
                questions: v("questions"),
                feedback: v("feedback"),
                mistakes: v("mistakes"),
              },
            },
          ],
          back,
        );
      }}
    >
      <Text label="Round" name="title" value={b?.title} {...required} />
      <Pick
        label="Outcome"
        name="outcome"
        value={b?.outcome}
        options={outcomes}
      />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={b?.day ?? day(1)}
        required
      />
      <Text label="Time" name="time" type="time" value={b?.time} required />
      <Text
        label="Time zone"
        name="zone"
        list="zones"
        value={b?.zone ?? "Asia/Kolkata"}
        {...required}
      />
      {repeated && (
        <Field label={`Which ${repeated.time}?`}>
          <select
            key={repeated.key}
            name="fold"
            defaultValue={repeated.key === saved?.key ? b?.fold : ""}
          >
            <option value="">Choose</option>
            {folds.map((f, i) => (
              <option key={f} value={f}>
                {f}, {indiaClock(repeated.moments[i])} IST
              </option>
            ))}
          </select>
        </Field>
      )}
      <datalist id="zones">
        {Intl.supportedValuesOf("timeZone").map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
      <Text
        label="Minutes"
        name="minutes"
        type="number"
        min="1"
        max="1440"
        value={b?.minutes ?? 60}
        required
      />
      <Text label="Interviewer" name="interviewer" value={b?.interviewer} />
      <Text label="Meeting link" name="link" value={b?.link} {...link} />
      <Long label="Preparation" name="prep" value={b?.prep} />
      <Long label="Questions asked" name="questions" value={b?.questions} />
      <Long label="Feedback" name="feedback" value={b?.feedback} />
      <Long label="Mistakes" name="mistakes" value={b?.mistakes} />
    </RecordForm>
  );
}

function StageForm({
  application,
  edit,
  busy,
  error,
  save,
  back,
}: Track & {
  application: string;
  edit?: Rec<"stage">;
  back: () => void;
}) {
  return (
    <RecordForm
      title={edit ? "Edit stage" : "Add stage"}
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) =>
        save(
          [
            {
              kind: "stage",
              id: edit?.id ?? crypto.randomUUID(),
              parent: application,
              archived: edit?.archived ?? false,
              body: {
                stage: v("stage") as (typeof stages)[number],
                day: v("day"),
                note: v("note"),
              },
            },
          ],
          back,
        )
      }
    >
      <Pick
        label="Stage"
        name="stage"
        value={edit?.body.stage}
        options={stages}
      />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={edit?.body.day ?? day()}
        required
      />
      <Long label="Note" name="note" value={edit?.body.note} />
    </RecordForm>
  );
}

function RoundEntry({
  round,
  company,
  go,
  ...track
}: Track & {
  round: Rec<"round">;
  company: string;
  go: (v: View) => void;
}) {
  const b = round.body;
  const topic = children(track.records, "topic", round.id)[0];
  const issue = timeIssue(round);
  return (
    <div className={upcoming(round) ? "round up" : "round"}>
      <time dateTime={issue ? b.day : new Date(starts(round)).toISOString()}>
        {when(round)}
      </time>
      <b>{b.title}</b>
      <p>{[b.outcome, b.interviewer].filter(Boolean).join(" · ")}</p>
      {issue && <p>{issue}</p>}
      <Notes
        items={[
          ["Prepare", b.prep],
          ["Questions", b.questions],
          ["Feedback", b.feedback],
          ["Mistakes", b.mistakes],
        ]}
      />
      {topic && <p>In Learn as “{topic.body.title}”</p>}
      <div className="actions">
        {b.link && (
          <a href={b.link} target="_blank" rel="noreferrer">
            Join
          </a>
        )}
        {upcoming(round) && (
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([calendar(round, company)], { type: "text/calendar" }),
              );
              a.download = "interview-" + b.day + ".ics";
              a.click();
              URL.revokeObjectURL(a.href);
            }}
          >
            Calendar file
          </button>
        )}
        {b.mistakes && !topic && (
          <button onClick={() => go({ name: "mistake", round })}>
            Review this mistake
          </button>
        )}
        <button
          aria-label={"Edit round: " + b.title}
          onClick={() => go({ name: "round", edit: round })}
        >
          Edit
        </button>
        {!issue && (
          <button
            disabled={track.busy}
            aria-label={"Archive round: " + b.title}
            onClick={() => track.save([{ ...round, archived: true }])}
          >
            Archive
          </button>
        )}
      </div>
    </div>
  );
}

function ApplicationDetails({
  application,
  company,
  go,
  ...track
}: Track & {
  application: Rec<"application">;
  company: string;
  go: (v: View) => void;
}) {
  const { records, busy, save } = track;
  const b = application.body;
  const log = children(records, "stage", application.id);
  const rounds = children(records, "round", application.id);
  return (
    <>
      <dl>
        <div>
          <dt>Stage</dt>
          <dd>{stageOf(records, application.id)?.body.stage ?? "Not set"}</dd>
        </div>
        <div>
          <dt>Next step</dt>
          <dd>
            {b.step || "Not set"}
            {b.followUp && (
              <>
                <br />
                Follow up {shortDate(b.followUp)}
              </>
            )}
          </dd>
        </div>
        <div>
          <dt>Contact</dt>
          <dd>{b.contact || "Not given"}</dd>
        </div>
        <div>
          <dt>CV version</dt>
          <dd>{b.cv || "Not given"}</dd>
        </div>
        {b.referral && (
          <div>
            <dt>Referred by</dt>
            <dd>{b.referral}</dd>
          </div>
        )}
      </dl>
      <div className="actions">
        <button onClick={() => go({ name: "application", edit: application })}>
          Edit application
        </button>
        <button
          disabled={busy}
          onClick={() =>
            save([{ ...application, archived: !application.archived }])
          }
        >
          {application.archived ? "Restore application" : "Archive application"}
        </button>
      </div>
      <div className="bar">
        <h3>Interview timeline</h3>
        <button onClick={() => go({ name: "round" })}>+ Add round</button>
      </div>
      {!rounds.some(active) && <p>No interviews scheduled.</p>}
      {rounds
        .filter(active)
        .sort((x, y) => roundOrder(y) - roundOrder(x))
        .map((r) => (
          <RoundEntry
            key={r.id}
            round={r}
            company={company}
            go={go}
            {...track}
          />
        ))}
      <Removed
        items={rounds}
        busy={busy}
        label={(r) => (r as Rec<"round">).body.title}
        restore={(r) => save([r])}
      />
      <div className="bar">
        <h3>Stage history</h3>
        <button onClick={() => go({ name: "stage" })}>+ Add stage</button>
      </div>
      {log
        .filter(active)
        .sort((x, y) => x.body.day.localeCompare(y.body.day))
        .reverse()
        .map((s) => (
          <div className="round" key={s.id}>
            <time dateTime={s.body.day}>{shortDate(s.body.day)}</time>
            <b>{s.body.stage}</b>
            {s.body.note && <p>{s.body.note}</p>}
            <div className="actions">
              <button
                aria-label={"Edit stage: " + s.body.stage}
                onClick={() => go({ name: "stage", edit: s })}
              >
                Edit
              </button>
              <button
                disabled={busy}
                aria-label={"Archive stage: " + s.body.stage}
                onClick={() => save([{ ...s, archived: true }])}
              >
                Archive
              </button>
            </div>
          </div>
        ))}
      <Removed
        items={log}
        busy={busy}
        label={(r) => {
          const { stage, day } = (r as Rec<"stage">).body;
          return stage + " · " + shortDate(day);
        }}
        restore={(r) => save([r])}
      />
    </>
  );
}

function JobDetails({
  posting,
  application,
  select,
  ...track
}: Track & {
  posting: Rec<"posting">;
  application?: Rec<"application">;
  select: (application?: string) => void;
}) {
  const [view, go] = useState<View>({ name: "details" });
  const { records, busy, error, save } = track;
  const b = posting.body;
  const back = () => go({ name: "details" });
  const related = children(records, "application", posting.id);
  if (view.name === "posting")
    return (
      <PostingForm {...track} posting={posting} done={back} cancel={back} />
    );
  if (view.name === "application")
    return (
      <ApplicationForm
        {...track}
        posting={posting.id}
        edit={view.edit}
        cancel={back}
        done={(id) => {
          select(id);
          back();
        }}
      />
    );
  if (view.name === "mistake")
    return (
      <TopicForm
        {...track}
        draft={{
          round: view.round.id,
          title: view.round.body.title + " at " + b.company,
          mistakes: view.round.body.mistakes,
        }}
        done={back}
        cancel={back}
      />
    );
  if (application && view.name === "round")
    return (
      <RoundForm
        {...track}
        application={application.id}
        edit={view.edit}
        back={back}
      />
    );
  if (application && view.name === "stage")
    return (
      <StageForm
        {...track}
        application={application.id}
        edit={view.edit}
        back={back}
      />
    );
  return (
    <>
      <div
        className="switcher"
        role="group"
        aria-label="Applications for this role"
      >
        {related.map((a) => {
          const first = children(records, "stage", a.id)
            .filter(active)
            .map((s) => s.body.day)
            .sort()[0];
          return (
            <button
              key={a.id}
              aria-pressed={application?.id === a.id}
              onClick={() => select(a.id)}
            >
              {a.body.channel}
              {first && " · " + shortDate(first)}
              {a.archived && " · Archived"}
            </button>
          );
        })}
        <button onClick={() => go({ name: "application" })}>
          + New application
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {application ? (
        <ApplicationDetails
          key={application.id}
          {...track}
          application={application}
          company={b.company}
          go={go}
        />
      ) : (
        <p>You have not applied for this job yet.</p>
      )}
      <details open={!application}>
        <summary>Job details</summary>
        <p>
          {[b.pay, b.work, b.city, b.source].filter(Boolean).join(" · ") ||
            "No details saved."}
        </p>
        <Notes
          items={[
            ["Skill gaps", b.gaps],
            ["Match notes", b.notes],
            ["Job description", b.description],
          ]}
        />
        <div className="actions">
          {b.url && (
            <a href={b.url} target="_blank" rel="noreferrer">
              Open job
            </a>
          )}
          <button onClick={() => go({ name: "posting" })}>Edit job</button>
          <button
            disabled={busy}
            onClick={() => save([{ ...posting, archived: !posting.archived }])}
          >
            {posting.archived ? "Restore job" : "Archive job"}
          </button>
        </div>
      </details>
    </>
  );
}

function ImportJobs({ records, busy, error, importJobs }: Track) {
  const [rows, preview] = useState<JobRow[]>();
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState("");
  const fresh = rows?.filter((r) => r.state === "New") ?? [];
  function read(text: string) {
    setResult("");
    setProblem("");
    preview(undefined);
    if (!text.trim()) return;
    try {
      preview(previewJobs(JSON.parse(text), records));
    } catch (e: any) {
      setProblem(
        e instanceof SyntaxError ? "This is not valid JSON." : e.message,
      );
    }
  }
  return (
    <div className="recordForm">
      <label>
        JSON file
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) read(await file.text());
          }}
        />
      </label>
      <label>
        Or paste JSON
        <textarea
          rows={6}
          placeholder={
            '{"version":1,"jobs":[{"role":"…","company":"…","url":"https://…"}]}'
          }
          onChange={(e) => read(e.target.value)}
        />
      </label>
      <p className="note">
        Each job needs a role, a company, and either a link or a provider with
        an externalId. Jobs you already have are left as they are.
      </p>
      <div aria-live="polite">
        {rows && !result && (
          <ul aria-label="Import preview">
            {rows.map((r, i) => (
              <li key={i}>
                <span>{r.label}</span> <b>{r.state}</b>
              </li>
            ))}
          </ul>
        )}
        {result && <p>{result}</p>}
      </div>
      <div className="recordSave">
        {(problem || error) && <p role="alert">{problem || error}</p>}
        <button
          className="primary"
          disabled={busy || !fresh.length || !!result}
          onClick={() =>
            importJobs(
              fresh.map((r) => r.body),
              (added) =>
                setResult(added + (added === 1 ? " job" : " jobs") + " added."),
            )
          }
        >
          {busy
            ? "Saving…"
            : rows && !fresh.length
              ? "No new jobs"
              : "Import " + (fresh.length || "") + " new"}
        </button>
      </div>
    </div>
  );
}

// Tells apart several applications to one company.
function sourceOf(
  records: Rec[],
  posting: Rec<"posting">,
  a: Rec<"application">,
) {
  const all = children(records, "application", posting.id);
  const first = children(records, "stage", a.id)
    .filter(active)
    .map((s) => s.body.day)
    .sort()[0];
  return [
    posting.body.externalId && "Job " + posting.body.externalId,
    all.length > 1 &&
      `Application ${all.findIndex((x) => x.id === a.id) + 1} of ${all.length}`,
    a.body.channel,
    first && "started " + shortDate(first),
    a.body.cv && "CV " + a.body.cv,
  ]
    .filter(Boolean)
    .join(" · ");
}
type Offered = { posting: Rec<"posting">; source: string; offer: Offer };
function Offers({ offers }: { offers: Offered[] }) {
  const total = ({ offer }: Offered) => {
    const known = offerFields
      .map(([key]) => offer[key])
      .filter((v) => v !== null);
    if (!known.length) return "Not given";
    return (
      money(
        offer,
        known.reduce((sum, v) => sum + v, 0),
      ) + (known.length < offerFields.length ? " + unknown" : "")
    );
  };
  return (
    <div className="offers">
      {offers.map((o, i) => (
        <section
          key={i}
          aria-label={[
            o.posting.body.company,
            o.posting.body.role,
            o.source,
          ].join(", ")}
        >
          <h3>{o.posting.body.company}</h3>
          <p>
            {o.posting.body.role}
            <br />
            {o.source}
          </p>
          <dl>
            {offerFields.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{money(o.offer, o.offer[key])}</dd>
              </div>
            ))}
            <div>
              <dt>First-year total</dt>
              <dd>{total(o)}</dd>
            </div>
            <div>
              <dt>Benefits</dt>
              <dd>{o.offer.benefits || "Not given"}</dd>
            </div>
          </dl>
        </section>
      ))}
    </div>
  );
}

type Row = { posting: Rec<"posting">; application?: Rec<"application"> };
export default function Career(track: Track) {
  const { records } = track;
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [open, setOpen] = useState<{ posting: string; application?: string }>();
  const [panel, show] = useState<"add" | "import" | "offers">();
  const postings = children(records, "posting");
  const rows: Row[] = postings.flatMap((posting): Row[] => {
    const own = children(records, "application", posting.id);
    return own.length
      ? own.map((application) => ({ posting, application }))
      : [{ posting }];
  });
  const isArchived = (r: Row) =>
    r.posting.archived || !!r.application?.archived;
  const inUse = rows.filter((r) => !isArchived(r));
  const stageName = (r: Row) =>
    r.application
      ? (stageOf(records, r.application.id)?.body.stage ?? "Not set")
      : "Saved";
  const rounds = (r: Row) =>
    r.application
      ? children(records, "round", r.application.id)
          .filter(upcoming)
          .sort((a, b) => starts(a) - starts(b))
      : [];
  const term = query.trim().toLowerCase();
  const matches = rows.filter(
    (r) =>
      isArchived(r) === (stage === "Archived") &&
      (!stage || stage === "Archived" || stageName(r) === stage) &&
      (r.posting.body.role + " " + r.posting.body.company)
        .toLowerCase()
        .includes(term),
  );
  const next = inUse
    .flatMap((row) => rounds(row).map((round) => ({ row, round })))
    .sort((a, b) => starts(a.round) - starts(b.round))[0];
  const unsettled = inUse.flatMap((row) =>
    children(records, "round", row.application?.id ?? "")
      .filter(
        (r) => active(r) && r.body.outcome === "Scheduled" && !settled(r.body),
      )
      .map((round) => ({ row, round })),
  );
  const offers = inUse.flatMap(({ posting, application }) =>
    application?.body.offer
      ? [
          {
            posting,
            source: sourceOf(records, posting, application),
            offer: application.body.offer,
          },
        ]
      : [],
  );
  const select = (r: Row) =>
    setOpen({ posting: r.posting.id, application: r.application?.id });
  const selected = postings.find((p) => p.id === open?.posting);
  const [hour, minute] = next ? clock(next.round).split(":") : [];
  const nextDay = next && indiaDay(next.round);
  return (
    <div className="career">
      <section className="next" aria-label="Next interview">
        <div className="summary">
          <small>{next ? "Next up" : "Interviews"}</small>
          {next ? (
            <>
              <button
                className="nextTitle"
                aria-haspopup="dialog"
                onClick={() => select(next.row)}
              >
                {next.round.body.title}
              </button>
              <div className="area">
                {next.row.posting.body.company}
                <span className="role"> · {next.row.posting.body.role}</span>
              </div>
            </>
          ) : (
            <h2>
              {rows.length ? "No interviews scheduled." : "Add your first job."}
            </h2>
          )}
        </div>
        {next && nextDay && (
          <div className="when">
            <time dateTime={new Date(starts(next.round)).toISOString()}>
              {hour}
              <span>:</span>
              {minute}
            </time>
            <div>
              {nextDay === day()
                ? "Today"
                : nextDay === day(1)
                  ? "Tomorrow"
                  : shortDate(nextDay)}{" "}
              · IST
            </div>
          </div>
        )}
      </section>
      {unsettled.map(({ row, round }) => (
        <button key={round.id} onClick={() => select(row)}>
          Check time: {round.body.title} · {row.posting.body.company}
        </button>
      ))}
      <div className="bar">
        <h2>
          Applications <span aria-live="polite">{matches.length}</span>
        </h2>
        <div className="filters">
          <label>
            Role or company
            <Icon name="Search" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Stage
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">All stages</option>
              {["Saved", ...stages, "Archived"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="actions">
        <button aria-haspopup="dialog" onClick={() => show("add")}>
          + Add job
        </button>
        <button aria-haspopup="dialog" onClick={() => show("import")}>
          Import jobs
        </button>
        {offers.length > 1 && (
          <button aria-haspopup="dialog" onClick={() => show("offers")}>
            Compare offers
          </button>
        )}
      </div>
      {matches.length > 0 && (
        <table aria-label="Applications">
          <thead>
            <tr>
              <th>Role / Company</th>
              <th>Stage</th>
              <th>Application</th>
              <th>Next step</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {matches.map((r) => {
              const { role, company, city } = r.posting.body;
              const a = r.application?.body;
              const round = rounds(r)[0];
              const due = round ? indiaDay(round) : a?.followUp;
              const latest =
                r.application && stageOf(records, r.application.id)?.body.day;
              return (
                <tr key={r.application?.id ?? r.posting.id}>
                  <td>
                    <button
                      aria-haspopup="dialog"
                      aria-label={[
                        `${role} at ${company}`,
                        a?.channel ?? "not applied",
                      ].join(", ")}
                      onClick={() => select(r)}
                    >
                      {role}
                      <small>
                        {[company, city].filter(Boolean).join(" · ")}
                      </small>
                    </button>
                  </td>
                  <td>{stageName(r)}</td>
                  <td>
                    {a ? a.channel : "Not applied"}
                    {latest && <small>{shortDate(latest)}</small>}
                  </td>
                  <td>
                    {round?.body.title ?? (a?.step || "Not set")}
                    {due && (
                      <small className={due <= day(1) ? "soon" : undefined}>
                        {shortDate(due)}
                        {round && " · " + clock(round)}
                      </small>
                    )}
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
          {rows.length
            ? "No matching roles"
            : "Jobs you add or import appear here."}
        </p>
      )}
      {open && selected && (
        <Drawer
          title={selected.body.role}
          subtitle={[
            selected.body.company,
            selected.body.city,
            selected.body.work,
            selected.archived && "Archived",
          ]
            .filter(Boolean)
            .join(" · ")}
          onClose={() => setOpen(undefined)}
        >
          <JobDetails
            {...track}
            posting={selected}
            application={children(records, "application", selected.id).find(
              (a) => a.id === open.application,
            )}
            select={(application) =>
              setOpen({ posting: selected.id, application })
            }
          />
        </Drawer>
      )}
      {panel && (
        <Drawer
          title={
            panel === "add"
              ? "Add job"
              : panel === "import"
                ? "Import jobs"
                : "Compare offers"
          }
          subtitle="Career"
          onClose={() => show(undefined)}
        >
          {panel === "add" ? (
            <PostingForm
              {...track}
              done={(posting) => {
                show(undefined);
                setOpen({ posting });
              }}
              cancel={() => show(undefined)}
            />
          ) : panel === "import" ? (
            <ImportJobs {...track} />
          ) : (
            <Offers offers={offers} />
          )}
        </Drawer>
      )}
    </div>
  );
}
