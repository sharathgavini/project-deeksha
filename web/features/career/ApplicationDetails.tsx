import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Notes, Removed } from "../../ui/RecordForm.tsx";
import { roundOrder, stageOf, starts, timeIssue } from "./applications.ts";
import { calendar } from "./calendar.ts";
import { upcoming, when } from "./interviews.ts";

export type View =
  | { name: "details" }
  | { name: "posting" }
  | { name: "application"; edit?: Rec<"application"> }
  | { name: "stage"; edit?: Rec<"stage"> }
  | { name: "round"; edit?: Rec<"round"> }
  | { name: "mistake"; round: Rec<"round"> };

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

export function ApplicationDetails({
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
