import { useState } from "react";
import {
  areas,
  type Slot,
  type Template,
} from "../../../src/contracts/plan.ts";
import { Field } from "../../ui/Controls.tsx";
import { Drawer } from "../../ui/Drawer.tsx";
import { useUnsaved } from "../../ui/useUnsaved.tsx";

export function TemplateEditor({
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
  const { form, sent, question } = useUnsaved(busy);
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
        {...form}
        className="templateForm"
        onSubmit={(e) => {
          e.preventDefault();
          save(rows);
          sent();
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
          <button className="primary" disabled={busy} aria-busy={busy}>
            {busy ? "Saving…" : "Save template"}
          </button>
        </div>
        {question}
      </form>
    </Drawer>
  );
}
