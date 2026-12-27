import type { Rec } from "../../../src/contracts/records.ts";
import { useAccountFacts } from "../../shared/history.ts";
import { Notes } from "../../ui/RecordForm.tsx";
import { dueTopics } from "../learn/schedule.ts";

export function StudyTopic({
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

export function DueCards({
  records,
  open,
}: {
  records: Rec[];
  open: (topic: Rec<"topic">) => void;
}) {
  const due = dueTopics(records, useAccountFacts().topics);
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
