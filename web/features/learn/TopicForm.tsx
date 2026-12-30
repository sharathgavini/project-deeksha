import type { Rec } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { Long, RecordForm, Text, numberOrNull } from "../../ui/RecordForm.tsx";
import { newId } from "../../shared/newId.ts";

export function TopicForm({
  topic,
  capture,
  draft,
  records,
  busy,
  error,
  save,
  done,
  cancel,
}: Omit<Track, "importJobs"> & {
  topic?: Rec<"topic">;
  capture?: { title: string; note: string };
  // Starting values and origin for a mistake carried over from an interview.
  draft?: { round: string; title: string; mistakes: string };
  done: (id: string) => void;
  cancel: () => void;
}) {
  const b = topic?.body;
  const subjects = new Set(
    records.map((r) => (r.kind === "topic" ? r.body.subject : "")),
  );
  subjects.delete("");
  return (
    <RecordForm
      title={topic ? "Edit topic" : draft ? "Review this mistake" : "New topic"}
      heading={!!topic || !!draft}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const id = topic?.id ?? newId("topic");
        save(
          [
            {
              kind: "topic",
              id,
              parent: topic ? topic.parent : (draft?.round ?? null),
              archived: topic?.archived ?? false,
              body: {
                subject: v("subject"),
                title: v("title"),
                cue: v("cue"),
                ...(b?.answer !== undefined && {
                  answer: v("answer"),
                  exercise: v("exercise"),
                }),
                learned: v("learned"),
                minutes: numberOrNull(v("minutes")),
                confidence: numberOrNull(v("confidence")),
                notebook: v("notebook"),
                link: v("link"),
                mistakes: v("mistakes"),
              },
            },
          ],
          () => done(id),
        );
      }}
    >
      <Text
        label="Subject"
        name="subject"
        value={b?.subject ?? (draft && "Interview")}
        list="subjects"
        required
        pattern=".*\S.*"
      />
      <datalist id="subjects">
        {[...subjects].map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <Text
        label="Term or topic"
        name="title"
        value={b?.title ?? draft?.title ?? capture?.title}
        required
        pattern=".*\S.*"
      />
      <Long label="Cue" name="cue" value={b?.cue ?? capture?.note} />
      {b?.answer !== undefined && (
        <>
          <Long label="Model answer" name="answer" value={b.answer} />
          <Long label="Practical exercise" name="exercise" value={b.exercise} />
        </>
      )}
      <Text
        label="Learned on (starts recall)"
        name="learned"
        type="date"
        max="9999-12-25"
        value={b?.learned ?? (capture ? "" : day())}
      />
      <Text
        label="Planned minutes"
        name="minutes"
        type="number"
        min="1"
        max="1440"
        value={b?.minutes}
      />
      <Text
        label="Confidence (1 to 5)"
        name="confidence"
        type="number"
        min="1"
        max="5"
        value={b?.confidence}
      />
      <Text
        label="Goodnotes reference"
        name="notebook"
        placeholder="System Design / T001"
        value={b?.notebook}
      />
      <Text
        label="Problem link"
        name="link"
        type="url"
        pattern="https?://.+"
        maxLength={2000}
        value={b?.link}
      />
      <Long
        label="Mistakes"
        name="mistakes"
        value={b?.mistakes ?? draft?.mistakes}
      />
    </RecordForm>
  );
}
