import type { Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";
import { Notes } from "../../ui/RecordForm.tsx";
import { starts, timeIssue } from "../career/applications.ts";

export function RoundPrep({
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
