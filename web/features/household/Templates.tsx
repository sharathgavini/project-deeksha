import { useState } from "react";
import type { Home } from "../../../src/contracts/household.ts";
import { day, shift, shortDate, weekOf, weekday } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import type { Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { RecordForm, Removed, Text } from "../../ui/RecordForm.tsx";
import { inWeek, portionsFor, sharedOf } from "./meals.ts";
import { copyWeek, fillFrom, templateOf, type Fill } from "./weekTemplates.ts";

const fillText = ({ add, taken, past, meat }: Fill) =>
  [
    add.length ? "Adds " + plural(add.length, "meal") : "Nothing to add",
    taken && plural(taken, "meal") + " already planned there",
    meat && plural(meat, "meal") + " not marked vegetarian, on vegetarian days",
    past && plural(past, "meal") + " on days already over",
  ]
    .filter(Boolean)
    .join(". ") + ".";

// Fills free meals from the week before or from a template, and saves the week
// on screen as one.
export function Templates({
  home,
  week,
  busy,
  error,
  share,
  close,
}: Track & { home: Home; week: string; close: () => void }) {
  const today = day();
  const [on, choose] = useState(
    today > week && today < shift(week, 7) ? today : week,
  );
  const [saving, save] = useState(false);
  const last = copyWeek(home, shift(week, -7), week, today);
  const saved = sharedOf(home, "template");
  const planned = new Set(
    inWeek(home, week)
      .filter((d) => portionsFor(d.body, home) > 0)
      .map((d) => d.body.day),
  );
  return (
    <>
      {error && !saving && <p role="alert">{error}</p>}
      <section aria-label="Last week">
        <h3>Last week</h3>
        <p>{fillText(last)}</p>
        <div className="actions">
          <button
            disabled={busy || !last.add.length}
            onClick={() => share(last.add, close)}
          >
            Copy last week
          </button>
        </div>
      </section>
      <section aria-label="Templates">
        <h3>Templates</h3>
        {!saved.some((t) => !t.archived) && (
          <p>Save a week, or one day such as a long ride day, to reuse it.</p>
        )}
        {saved.some((t) => !t.archived && t.body.days === 1) && (
          <Field label="Day to fill">
            <select value={on} onChange={(e) => choose(e.target.value)}>
              {weekOf(week).map((d) => (
                <option key={d} value={d}>
                  {weekday(d)}, {shortDate(d)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {saved
          .filter((t) => !t.archived)
          .map((t) => {
            const { title, days } = t.body;
            const next = fillFrom(home, t.body, days === 1 ? on : week, today);
            return (
              <div className="template" key={t.id}>
                <span>
                  {title}
                  <small>
                    {days === 1 ? "One day" : "Whole week"} · {fillText(next)}
                  </small>
                </span>
                <span className="actions">
                  <button
                    disabled={busy || !next.add.length}
                    aria-label={"Use " + title}
                    onClick={() => share(next.add, close)}
                  >
                    Use
                  </button>
                  <button
                    disabled={busy}
                    aria-label={"Archive " + title}
                    onClick={() => share([{ ...t, archived: true }])}
                  >
                    Archive
                  </button>
                </span>
              </div>
            );
          })}
        <Removed
          items={saved}
          busy={busy}
          label={(t) => t.body.title}
          restore={(t) => share([t])}
        />
      </section>
      {planned.size > 0 && !saving && (
        <div className="actions">
          <button onClick={() => save(true)}>Save this week or a day</button>
        </div>
      )}
      {saving && (
        <RecordForm
          title="Save as a template"
          action="Save template"
          busy={busy}
          error={error}
          cancel={() => save(false)}
          submit={(v) => {
            const from = v("from");
            share(
              [
                templateOf(
                  home,
                  from === "week" ? week : from,
                  from === "week" ? 7 : 1,
                  v("title"),
                ),
              ],
              () => save(false),
            );
          }}
        >
          <Text label="Template name" name="title" required pattern=".*\S.*" />
          <Field label="Save">
            <select name="from">
              <option value="week">Whole week</option>
              {weekOf(week)
                .filter((d) => planned.has(d))
                .map((d) => (
                  <option key={d} value={d}>
                    {weekday(d)}
                  </option>
                ))}
            </select>
          </Field>
          <p>A template with the same name is replaced.</p>
        </RecordForm>
      )}
    </>
  );
}
