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
import { defaults, endTime, routine } from "./schedule.ts";
import "./planner.css";

export function Planner({
  data,
  date,
  chosen,
  busy,
  save,
  office,
  routines,
  week,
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
  week: () => void;
  error: string;
}) {
  const [name, choose] = useState<Template>("Work");
  const [editing, edit] = useState(false);
  const [open, setOpen] = useState(false);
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
  const enabledTitles = slots.filter((s) => s.enabled).map((s) => s.title);
  const preview =
    enabledTitles.length > 4
      ? `${enabledTitles.slice(0, 4).join(" · ")} · +${enabledTitles.length - 4}`
      : enabledTitles.join(" · ");
  return (
    <section className="planner" aria-label="Plan routines">
      <div className="plannerActions">
        <button className="plannerLink" onClick={week}>
          Plan week
        </button>
        <button
          className="plannerLink"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          Templates {open ? "▴" : "▾"}
        </button>
      </div>
      {chosen.state === "ready" && dayEmpty && count > 0 && !open && (
        <div className="plannerHint">
          <div>
            <b>{name} template</b>
            <span>{preview}</span>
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
          <div className="templateBar">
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
            <button className="plannerLink" onClick={() => edit(true)}>
              Edit template
            </button>
            <button
              className="plannerLink"
              disabled={chosen.state !== "ready"}
              onClick={() => office(officeStart)}
            >
              + Office block
            </button>
            <button
              className="plannerLink"
              aria-haspopup="dialog"
              onClick={routines}
            >
              Routines
            </button>
          </div>
          <p>
            {slots
              .filter((s) => s.enabled)
              .map((s) => s.title)
              .join(" · ") || "No routines enabled"}
          </p>
          <label>
            <input
              type="checkbox"
              checked={repeat}
              onChange={(e) => setRepeat(e.target.checked)}
            />{" "}
            Repeat for 7 days
          </label>
          {chosen.state === "ready" && (
            <div className="templateBar">
              <button
                className="plannerAccent"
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
            </div>
          )}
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
