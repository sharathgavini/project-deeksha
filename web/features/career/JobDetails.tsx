import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Notes } from "../../ui/RecordForm.tsx";
import { TopicForm } from "../learn/TopicForm.tsx";
import { ApplicationDetails, type View } from "./ApplicationDetails.tsx";
import { ApplicationForm } from "./ApplicationForm.tsx";
import { PostingForm } from "./PostingForm.tsx";
import { RoundForm } from "./RoundForm.tsx";
import { StageForm } from "./StageForm.tsx";

export function JobDetails({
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
