import { useState } from "react";
import {
  defaults,
  templates,
  routine,
  endTime,
  areas,
  type Slot,
  type Template,
  type Data,
  type Item,
} from "./plan";
import { Drawer } from "./ui/Drawer";
import { Field } from "./ui/Controls";
import "./planner.css";

function TemplateEditor({
  name,
  slots,
  busy,
  save,
  close,
  error,
}: {
  name: Template;
  slots: Slot[];
  busy: boolean;
  save: (slots: Slot[]) => void;
  close: () => void;
  error: string;
}) {
  const [rows, set] = useState(slots);
  function update(key: string, patch: Partial<Slot>) {
    set(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }
  return (
    <Drawer
      title={name + " template"}
      subtitle="Changes apply only to new occurrences."
      onClose={close}
    >
      <form
        className="templateForm"
        onSubmit={(e) => {
          e.preventDefault();
          save(rows);
        }}
      >
        {rows.map((row, i) => (
          <fieldset key={row.key}>
            <legend>
              <label>
                <input
                  type="checkbox"
                  checked={row.enabled}
                  onChange={(e) =>
                    update(row.key, { enabled: e.target.checked })
                  }
                />{" "}
                {row.title || "New routine"}
              </label>
            </legend>
            <Field label="Routine">
              <input
                required
                pattern=".*\S.*"
                maxLength={160}
                value={row.title}
                onChange={(e) => update(row.key, { title: e.target.value })}
              />
            </Field>
            <Field label="Area">
              <select
                value={row.area}
                onChange={(e) => update(row.key, { area: e.target.value })}
              >
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </Field>
            <Field label="Start">
              <input
                required
                type="time"
                value={row.time}
                onChange={(e) => update(row.key, { time: e.target.value })}
              />
            </Field>
            <Field label="Minutes">
              <input
                type="number"
                required={["3", "6"].includes(row.key)}
                min="1"
                max="1440"
                value={row.minutes ?? ""}
                onChange={(e) =>
                  update(row.key, {
                    minutes: e.target.value ? Number(e.target.value) : null,
                  })
                }
              />
            </Field>
            {row.key.startsWith("user-") && (
              <button
                type="button"
                onClick={() => {
                  if (confirm("Remove this routine from the template?"))
                    set(rows.filter((_, j) => i !== j));
                }}
              >
                Remove routine
              </button>
            )}
          </fieldset>
        ))}
        <button
          type="button"
          disabled={rows.length >= 64}
          onClick={() =>
            set([
              ...rows,
              {
                key: "user-" + crypto.randomUUID(),
                title: "",
                area: "Planner",
                time: "12:00",
                minutes: 30,
                enabled: true,
              },
            ])
          }
        >
          + Add routine
        </button>
        <div className="templateSave">
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save template"}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

export function Planner({
  data,
  date,
  busy,
  save,
  office,
  routines,
  week,
  error,
}: {
  data: Data;
  date: string;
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
  const [repeat, setRepeat] = useState(false);
  const slots = data.templates?.[name] ?? defaults(name);
  const loggedGym = data.items.find(
    (i) => i.id === date + "-1" && i.date === date && i.status !== "Skipped",
  );
  const gym = slots.find((s) => s.key === "1" && s.enabled);
  const officeStart =
    loggedGym?.time && loggedGym.timing
      ? endTime(loggedGym.time, loggedGym.timing.minutes)
      : gym?.minutes
        ? endTime(gym.time, gym.minutes)
        : "10:30";
  const dates = Array.from({ length: repeat ? 7 : 1 }, (_, i) =>
    new Date(Date.parse(date) + 86400000 * i).toISOString().slice(0, 10),
  );
  const next = dates.reduce(
    (items, d) => routine(d, data.modes[d] ?? "Normal", items, slots),
    data.items,
  );
  const count = next.length - data.items.length;
  return (
    <section className="planner" aria-label="Plan routines">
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
        <button onClick={() => edit(true)}>Edit template</button>
        <button onClick={() => office(officeStart)}>+ Office block</button>
        <button aria-haspopup="dialog" onClick={routines}>
          Routines
        </button>
        <button onClick={week}>Plan week</button>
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
      <div className="templateBar">
        <button
          className="primary"
          disabled={busy || !count}
          onClick={() => save(next)}
        >
          Apply template
        </button>
        <small role="status">
          {dates[0]}
          {repeat ? " – " + dates[6] : ""} ·{" "}
          {count ? count + " new entries" : "No missing entries"}. Existing
          entries stay in place.
        </small>
      </div>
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
