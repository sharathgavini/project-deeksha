import type { Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { usualMinutes, type SessionDraft } from "./sessions.ts";

// One session while it is typed, by itself or in a study plan.
export function SessionFields({
  records,
  draft: d,
  change,
  optional = false,
}: {
  records: Rec[];
  draft: SessionDraft;
  change: (next: SessionDraft) => void;
  // A block that never had a topic can do without.
  optional?: boolean;
}) {
  const put = (part: Partial<SessionDraft>) => change({ ...d, ...part });
  const topics = children(records, "topic").filter(
    (t) => active(t) || t.id === d.topic,
  );
  const subjects = [...new Set(topics.map((t) => t.body.subject))];
  const chosen = topics.find((t) => t.id === d.topic)?.body;
  return (
    <>
      <div className="wide">
        <Field label="Topic">
          <select
            required={!optional}
            value={d.topic}
            onChange={(e) => {
              const next = topics.find((t) => t.id === e.target.value);
              const usual = chosen?.minutes ?? usualMinutes;
              put({
                topic: e.target.value,
                // Follows the topic until someone types another number.
                ...(d.minutes === usual && {
                  minutes: next?.body.minutes ?? usualMinutes,
                }),
              });
            }}
          >
            <option value="">{optional ? "No topic" : "Choose"}</option>
            {subjects.map((subject) => (
              <optgroup key={subject} label={subject}>
                {topics
                  .filter((t) => t.body.subject === subject)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.body.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Objective">
        <textarea
          rows={2}
          value={d.objective}
          onChange={(e) => put({ objective: e.target.value })}
        />
      </Field>
      <Field label="Date (optional)">
        <input
          type="date"
          max="9999-12-25"
          value={d.date}
          onChange={(e) =>
            put({ date: e.target.value, ...(!e.target.value && { time: "" }) })
          }
        />
      </Field>
      <Field label="Start (optional)">
        <input
          type="time"
          disabled={!d.date}
          value={d.time}
          onChange={(e) => put({ time: e.target.value })}
        />
      </Field>
      <Field label="Planned minutes">
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max="1440"
          required
          value={d.minutes || ""}
          onChange={(e) => put({ minutes: Number(e.target.value) })}
        />
      </Field>
      <Field label="Questions, exercises or resources">
        <textarea
          rows={2}
          maxLength={20000}
          value={d.material}
          onChange={(e) => put({ material: e.target.value })}
        />
      </Field>
    </>
  );
}
