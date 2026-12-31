import { useEffect, useState } from "react";
import { active, children, type Track } from "../../shared/records.ts";
import { shortDate, day } from "../../shared/dates.ts";
import { period, useHistory, usePages } from "../../shared/history.ts";
import { mealName, mealTypes } from "../../shared/meals.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Field } from "../../ui/Controls.tsx";
import { Loaded, Turns } from "../../ui/Loaded.tsx";
import { Notes } from "../../ui/RecordForm.tsx";
import { LogFood } from "../household/LogFood.tsx";
import { MealForm } from "../nutrition/MealForm.tsx";
import { mealOf } from "../../../src/contracts/meals.ts";
import { onDay } from "../nutrition/intake.ts";
import { PhotoView } from "../nutrition/PhotoView.tsx";
import { eatenText } from "./eatenText.ts";

// Every meal that was logged with a photo, the latest first. Only for the
// person who logged them.
export function Photos(track: Track) {
  const { home, records, busy, error, save } = track;
  const [meal, pick] = useState("");
  const [typed, type] = useState("");
  const [text, search] = useState("");
  // Not at every letter.
  useEffect(() => {
    const timer = setTimeout(() => search(typed.trim()), 300);
    return () => clearTimeout(timer);
  }, [typed]);
  const [opened, open] = useState("");
  const [editing, edit] = useState(false);
  const pages = usePages(
    {
      view: "photos",
      ...(meal && { meal }),
      ...(text && { text }),
    },
    { local: false },
  );
  // By the page, and as saved now, so that a change shows at once.
  const place = new Map(pages.page?.records.map((r, i) => [r.kind + r.id, i]));
  const at = (id: string) => place.get("food" + id) ?? -1;
  const logs = children(records, "food")
    .filter((f) => at(f.id) >= 0 && active(f) && f.body.photo)
    .sort(
      (a, b) => b.body.day.localeCompare(a.body.day) || at(b.id) - at(a.id),
    );
  const log = children(records, "food").find(
    (f) => f.id === opened && active(f),
  );
  // The other dishes of that meal, which the photo stands for too.
  useHistory(log ? period(["food"], log.body.day) : null);
  const beside = log
    ? onDay(records, "food", log.body.day).filter(
        (f) => f.id !== log.id && mealOf(f.body) === mealOf(log.body),
      )
    : [];
  const close = () => {
    document.querySelector<HTMLDialogElement>(".drawer[open]")?.close();
    open("");
    edit(false);
  };
  return (
    <section aria-label="Photos">
      <div className="actions">
        <LogFood {...track} />
      </div>
      <p>
        Food you logged with a photo. Only you can see these. Add one with “Log
        other food”, or with “Add photo” on a meal you logged.
      </p>
      <div className="fields photoSearch">
        <Field label="Meal">
          <select value={meal} onChange={(e) => pick(e.target.value)}>
            <option value="">All meals</option>
            {mealTypes(home).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Dish or food">
          <input
            type="search"
            maxLength={200}
            value={typed}
            onChange={(e) => type(e.target.value)}
          />
        </Field>
      </div>
      <Loaded {...pages}>
        {!logs.length && <p>No photos here.</p>}
        <div className="photos">
          {logs.map(({ id, body: b }) => (
            <button key={id} aria-haspopup="dialog" onClick={() => open(id)}>
              <PhotoView id={b.photo!} title={b.title} small />
              <span>{b.title}</span>
              <small>
                {shortDate(b.day)} · {mealName(home, b)}
              </small>
            </button>
          ))}
        </div>
        <Turns what="photos" {...pages} />
      </Loaded>
      {log && (
        <Drawer
          title={log.body.title}
          subtitle={[
            mealName(home, log.body),
            shortDate(log.body.day),
            log.body.time,
          ]
            .filter(Boolean)
            .join(" · ")}
          onClose={close}
        >
          {editing ? (
            <MealForm
              {...track}
              kind="food"
              record={log}
              date={day()}
              done={() => edit(false)}
              cancel={() => edit(false)}
            />
          ) : (
            <>
              {error && <p role="alert">{error}</p>}
              {log.body.photo && (
                <PhotoView id={log.body.photo} title={log.body.title} />
              )}
              <p>{eatenText(log.body)}</p>
              {beside.length > 0 && (
                <p>With {beside.map((f) => f.body.title).join(", ")}</p>
              )}
              <Notes items={[["Note", log.body.note]]} />
              <div className="actions">
                <button onClick={() => edit(true)}>Edit</button>
                <button
                  disabled={busy}
                  onClick={() => {
                    const { photo: _, ...body } = log.body;
                    save([{ ...log, body }], close);
                  }}
                >
                  Delete photo
                </button>
              </div>
              <p>
                Deleting the photo keeps the log. The photo is gone for good.
              </p>
            </>
          )}
        </Drawer>
      )}
    </section>
  );
}
