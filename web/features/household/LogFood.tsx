import { useState } from "react";
import { placed } from "../../../src/contracts/meals.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { clockNow } from "../../shared/clock.ts";
import { day } from "../../shared/dates.ts";
import { mealName, suggestedMeal } from "../../shared/meals.ts";
import { type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { MealPick } from "../nutrition/MealPick.tsx";
import { RecordForm, Text } from "../../ui/RecordForm.tsx";
import { LogDate, make } from "../../ui/recordForms.tsx";
import { totalText } from "../nutrition/ItemFields.tsx";
import { MealForm } from "../nutrition/MealForm.tsx";
import { PhotoField } from "../nutrition/PhotoField.tsx";
import { totalOf } from "../nutrition/intake.ts";
import { scale } from "../nutrition/portions.ts";
import type { Photo } from "../nutrition/shrinkPhoto.ts";
import {
  DishRows,
  draftOf,
  eatingOf,
  itemsOf,
  makesOf,
  namedOf,
  type Draft,
} from "./DishRows.tsx";
import { useKnownDishes } from "./knownDishes.ts";
import "../../ui/records.css";
import "./household.css";

type Props = Track & { date: string; done: () => void; cancel: () => void };

// Logs what was eaten without a plan: a photo, some dishes, or both. Each dish is
// a log of its own, and the photo belongs to the first.
export function LogForm({
  date,
  home,
  records,
  busy,
  error,
  save,
  sendPhoto,
  done,
  cancel,
}: Props) {
  const me = home?.me ?? 0;
  const known = useKnownDishes({ home, records });
  const tools = { known, members: [me] };
  const eaters = [{ id: me, label: "Portions eaten" }];
  const [drafts, set] = useState<Draft[]>(() => [draftOf(tools)]);
  const [suggested] = useState(() => suggestedMeal(home, records));
  const [photo, choose] = useState<Photo>();
  const [sending, send] = useState(false);
  const [problem, setProblem] = useState("");
  const eatenOf = (d: Draft) =>
    scale(itemsOf(d), eatingOf(d, eaters) / makesOf(d)).map((i) => ({
      ...i,
      portioned: true as const,
    }));
  return (
    <RecordForm
      title="Log food"
      heading={false}
      busy={busy || sending}
      error={problem || error}
      cancel={cancel}
      submit={(v) => {
        const named = namedOf(drafts);
        if (!named.length && !photo) throw Error("Add a photo or a dish.");
        const base = {
          ...{ day: v("day"), time: v("time") },
          ...placed(v("meal")),
        };
        const logs: Rec[] = (named.length ? named : [draftOf(tools)]).map(
          (d, i) => {
            const portions = eatingOf(d, eaters);
            if (!portions) throw Error("Give each dish a portion.");
            const items = eatenOf(d);
            return make("food", {
              ...base,
              title: d.title.trim() || mealName(home, base),
              portions,
              items,
              note: d.note.trim(),
              origin: items.length || portions !== 1 ? "recipe" : "typed",
              ...(!i && photo && { photo: photo.id }),
            });
          },
        );
        if (!photo) {
          void save(logs, done);
          return;
        }
        setProblem("");
        send(true);
        sendPhoto(photo)
          .then(
            () => save(logs, done),
            (reason) => setProblem(reason.message),
          )
          .finally(() => send(false));
      }}
    >
      <PhotoField
        title="food"
        chosen={photo}
        choose={choose}
        remove={() => choose(undefined)}
      />
      <DishRows
        drafts={drafts}
        set={set}
        optional
        strict={false}
        eaters={eaters}
        tools={tools}
      />
      <div className="mealWhen">
        <MealPick home={home} value={suggested} />
        <LogDate value={date < day() ? date : day()} />
        <Text
          label="Time"
          name="time"
          type="time"
          value={date < day() ? "" : clockNow()}
        />
      </div>
      {drafts.some((d) => d.rows.length) && (
        <p role="status">
          {totalText(
            totalOf(
              drafts
                .filter((d) => d.title.trim() || d.rows.length)
                .map((d) => ({ items: eatenOf(d) })),
            ),
          )}
        </p>
      )}
    </RecordForm>
  );
}

const shut = () =>
  document.querySelector<HTMLDialogElement>(".drawer[open]")?.close();

// The button and its form, for the screens of Meals.
export function LogFood(track: Track) {
  const [open, show] = useState(false);
  const close = () => {
    shut();
    show(false);
  };
  return (
    <>
      <button aria-haspopup="dialog" onClick={() => show(true)}>
        + Log other food
      </button>
      {open && (
        <Drawer title="Log food" subtitle="What you ate" onClose={close}>
          <LogForm {...track} date={day()} done={close} cancel={close} />
        </Drawer>
      )}
    </>
  );
}

// One log, to change or to remove.
export function LoggedFood({
  log,
  close: gone,
  ...track
}: Track & { log: Rec<"food">; close: () => void }) {
  const close = () => {
    shut();
    gone();
  };
  const { photo, ...body } = log.body;
  return (
    <Drawer title={log.body.title} subtitle="What you ate" onClose={close}>
      <MealForm
        {...track}
        kind="food"
        record={log}
        date={log.body.day}
        done={close}
        cancel={close}
      />
      <button
        disabled={track.busy}
        onClick={() => track.save([{ ...log, archived: true, body }], close)}
      >
        Archive food{photo && " and delete its photo for good"}
      </button>
    </Drawer>
  );
}
