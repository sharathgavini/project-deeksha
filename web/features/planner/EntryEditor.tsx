import { useState, type ReactNode } from "react";
import {
  areas,
  titleLimit,
  noteLimit,
  states,
  type Item,
} from "../../../src/contracts/plan.ts";
import { Field } from "../../ui/Controls.tsx";
import { offToday } from "./schedule.ts";
import { leave } from "../../ui/unsaved.ts";
import { useUnsaved } from "../../ui/useUnsaved.tsx";
import "./editor.css";

// Moving a routine block by hand makes it an exception, which creating the
// workday again leaves alone.
const asException = (edited: Item, saved?: Item): Item =>
  edited.kind === "routine" &&
  saved &&
  (saved.time !== edited.time ||
    saved.date !== edited.date ||
    saved.area !== edited.area)
    ? { ...edited, kind: "custom" }
    : edited;

export function EntryEditor({
  entry: edit,
  saved,
  change,
  busy,
  save,
  addToday,
  cancel,
  remove,
  suggestArea,
  canShare,
  repeating,
  start,
  repeat,
  children,
}: {
  entry: Item;
  // As it was, unless it is new.
  saved?: Item;
  change: (entry: Item) => void;
  busy: boolean;
  save: (entry: Item) => void;
  addToday: (entry: Item) => void;
  cancel: () => void;
  remove: () => void;
  // Only with a local model.
  suggestArea?: () => void;
  canShare?: boolean;
  repeating?: boolean;
  // What a new entry can start from, and how often a task comes back.
  start?: ReactNode;
  repeat?: ReactNode;
  // What goes in the block, from the feature that knows about it.
  children?: ReactNode;
}) {
  const { form, sent, question } = useUnsaved(busy);
  // What was filled in before is not hidden.
  const [full] = useState(
    !!saved &&
      !!(saved.note || saved.shared || saved.timing?.actual !== undefined),
  );
  return (
    <form
      {...form}
      className="editor panel"
      onSubmit={(e) => {
        e.preventDefault();
        const { submitter } = e.nativeEvent as SubmitEvent;
        const today = submitter?.getAttribute("name") === "today";
        (today ? addToday : save)(asException(edit, saved));
        sent();
      }}
    >
      <Field label="Title">
        <input
          maxLength={Math.max(titleLimit, saved?.title.length ?? 0)}
          autoFocus
          required
          pattern=".*\S.*"
          title="A title needs more than spaces."
          value={edit.title}
          onChange={(e) =>
            change({
              ...edit,
              title: e.target.value,
              kind: edit.kind === "routine" ? "custom" : edit.kind,
            })
          }
        />
      </Field>
      {start}
      {canShare && !saved && (
        <div className="startWith">
          <small>With your partner</small>
          <div className="chips">
            {(
              [
                ["Gym together", "Gym with partner", "Health"],
                ["Evening walk", "Evening walk", "Health"],
              ] as const
            ).map(([label, title, area]) => (
              <button
                key={label}
                type="button"
                onClick={() => change({ ...edit, title, area, shared: true })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <section className="editorMain">
        <label>
          Date
          <input
            type="date"
            required={edit.kind === "block"}
            value={edit.date}
            onChange={(e) => change({ ...edit, date: e.target.value })}
          />
        </label>
        <label>
          Time
          <input
            type="time"
            required={edit.kind === "block"}
            value={edit.time}
            onChange={(e) => change({ ...edit, time: e.target.value })}
          />
        </label>
        <label>
          Area
          <select
            value={edit.area}
            onChange={(e) => change({ ...edit, area: e.target.value })}
          >
            {areas.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <Field label="Duration (minutes)">
          <input
            type="number"
            min="1"
            max="1440"
            required={edit.kind === "block"}
            value={edit.timing?.minutes ?? ""}
            onChange={(e) =>
              change({
                ...edit,
                kind: edit.kind === "routine" ? "custom" : edit.kind,
                timing: e.target.value
                  ? {
                      ...edit.timing,
                      minutes: Number(e.target.value),
                    }
                  : undefined,
                title:
                  edit.kind === "routine"
                    ? edit.title.replace(/ · (?:optional|\d+ min)$/, "")
                    : edit.title,
              })
            }
          />
        </Field>
        {edit.kind !== "routine" && edit.kind !== "custom" && (
          <Field label="Entry type">
            <select
              value={edit.kind ?? "task"}
              onChange={(e) =>
                change({
                  ...edit,
                  kind:
                    e.target.value === "task"
                      ? undefined
                      : (e.target.value as "block" | "goal"),
                })
              }
            >
              <option value="task">Task</option>
              <option value="block">Time block</option>
              <option value="goal">Goal</option>
            </select>
          </Field>
        )}
        {repeat}
      </section>
      {children}
      <details
        className="options"
        open={full}
        // A closed field cannot say why it stops the form.
        onInvalidCapture={(e) => (e.currentTarget.open = true)}
      >
        <summary>
          More options
          <small>
            {[
              edit.status !== "Pending" && edit.status,
              edit.shared && "Shared",
              edit.note && "Notes",
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </summary>
        <section>
          <label>
            State
            <select
              value={edit.status}
              onChange={(e) =>
                change({ ...edit, status: states[e.target.selectedIndex] })
              }
            >
              {states.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          {edit.timing && (
            <>
              <Field label="Actual minutes">
                <input
                  type="number"
                  min="0"
                  max="1440"
                  value={edit.timing.actual ?? ""}
                  onChange={(e) =>
                    change({
                      ...edit,
                      timing: {
                        ...edit.timing!,
                        actual:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value),
                      },
                    })
                  }
                />
              </Field>
              <Field label="Count as focused time">
                <select
                  value={edit.timing.focused ? "Yes" : "No"}
                  onChange={(e) =>
                    change({
                      ...edit,
                      timing: {
                        ...edit.timing!,
                        focused: e.target.value === "Yes",
                      },
                    })
                  }
                >
                  <option>No</option>
                  <option>Yes</option>
                </select>
              </Field>
            </>
          )}
        </section>
        {canShare && (
          <label className="share-toggle">
            <input
              type="checkbox"
              checked={Boolean(edit.shared)}
              onChange={(e) =>
                change({
                  ...edit,
                  shared: e.target.checked || undefined,
                })
              }
            />
            Share with partner (schedule only; logs stay private)
          </label>
        )}
        <label>
          Notes
          <textarea
            maxLength={Math.max(noteLimit, saved?.note.length ?? 0)}
            rows={4}
            value={edit.note}
            onChange={(e) => change({ ...edit, note: e.target.value })}
          />
        </label>
      </details>
      <div className="buttons">
        <button className="primary" disabled={busy}>
          Save
        </button>
        {/* Saves what was typed too, with today as the day. */}
        {!repeating && offToday(edit) && (
          <button name="today" disabled={busy}>
            Add to today
          </button>
        )}
        <button type="button" onClick={() => leave(cancel)}>
          Cancel
        </button>
        {saved && (
          <button type="button" disabled={busy} onClick={remove}>
            Remove
          </button>
        )}
        {suggestArea && (
          <button type="button" onClick={suggestArea}>
            Suggest area from title locally
          </button>
        )}
      </div>
      {question}
    </form>
  );
}
