import { useState } from "react";
import {
  templates,
  type Data,
  type Item,
  type Slot,
  type Template,
} from "../../../src/contracts/plan.ts";
import { shift, shortDate } from "../../shared/dates.ts";
import type { Status } from "../../shared/history.ts";
import { Field } from "../../ui/Controls.tsx";
export { EntryEditor } from "./EntryEditor.tsx";
import { TemplateEditor } from "./TemplateEditor.tsx";
import { byStart, defaults, routine } from "./schedule.ts";
import { endTime } from "../../shared/spans.ts";
import "./planner.css";

export function Planner({
  data,
  date,
  chosen,
  busy,
  save,
  office,
  routines,
  open,
  error,
}: {
  data: Data;
  date: string;
  // Whether the entries of the day and the six after it are here.
  chosen: Status;
  busy: boolean;
  save: (
    items: Item[],
    template?: Partial<Record<Template, Slot[]>>,
    after?: () => void,
  ) => void;
  office: (time: string) => void;
  routines: () => void;
  // Whether the templates show above the entries.
  open: boolean;
  error: string;
}) {
  const [name, choose] = useState<Template>("Work");
  const [editing, edit] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const slots = data.templates?.[name] ?? defaults(name);
  const loggedGym = data.items.find(
    (i) =>
      i.id === date + "-1" &&
      i.date === date &&
      !i.removed &&
      i.status !== "Skipped",
  );
  const gym = slots.find((s) => s.key === "1" && s.enabled);
  const officeStart =
    loggedGym?.time && loggedGym.timing
      ? endTime(loggedGym.time, loggedGym.timing.minutes)
      : gym?.minutes
        ? endTime(gym.time, gym.minutes)
        : "10:30";
  const dates = Array.from({ length: repeat ? 7 : 1 }, (_, i) =>
    shift(date, i),
  );
  const next = dates.reduce(
    (items, d) => routine(d, data.modes[d] ?? "Normal", items, slots),
    data.items,
  );
  const count = next.length - data.items.length;
  const dayEmpty = !data.items.some((i) => !i.removed && i.date === date);
  const times = slots
    .filter((s) => s.enabled)
    .map((s) => s.time)
    .sort();
  return (
    <section className="planner" aria-label="Plan routines">
      {chosen.state === "ready" && dayEmpty && count > 0 && !open && (
        <div className="plannerHint">
          <div>
            <b>{name} template</b>
            <span>
              {times.length} {times.length === 1 ? "entry" : "entries"}, first
              at {times[0]}
            </span>
          </div>
          <button
            className="plannerAccent"
            disabled={busy}
            onClick={() => save(next)}
          >
            + Add
          </button>
        </div>
      )}
      {open && (
        <div className="plannerDrawer">
          <Field label="Day template">
            <select
              value={name}
              onChange={(e) => choose(e.target.value as Template)}
            >
              {templates.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <ul className="slots">
            {byStart(slots)
              .filter((s) => s.enabled)
              .map((s) => (
                <li key={s.key}>
                  <time>{s.time}</time> {s.title}
                </li>
              ))}
            {!slots.some((s) => s.enabled) && <li>No routines enabled</li>}
          </ul>
          <label className="check">
            <input
              type="checkbox"
              checked={repeat}
              onChange={(e) => setRepeat(e.target.checked)}
            />
            Repeat for 7 days
          </label>
          {chosen.state === "ready" && (
            <>
              <button
                className="primary"
                disabled={busy || !count}
                onClick={() => save(next)}
              >
                Apply template
              </button>
              <small role="status">
                {shortDate(dates[0])}
                {repeat ? " – " + shortDate(dates[6]) : ""} ·{" "}
                {count ? count + " new entries" : "No missing entries"}.
              </small>
            </>
          )}
          <div className="quietList">
            <button onClick={() => edit(true)}>Edit template</button>
            <button aria-haspopup="dialog" onClick={routines}>
              Routines
            </button>
            <button
              disabled={chosen.state !== "ready"}
              onClick={() => office(officeStart)}
            >
              + Office block
            </button>
          </div>
        </div>
      )}
      {editing && (
        <TemplateEditor
          name={name}
          slots={slots}
          busy={busy}
          error={error}
          close={() => edit(false)}
          save={(rows) => save(data.items, { [name]: rows }, () => edit(false))}
        />
      )}
    </section>
  );
}
