import { lazy, useState } from "react";
import { flushSync } from "react-dom";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import { period, useHistory } from "../../shared/history.ts";
import { withIds, type Ids } from "../../shared/newId.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { onToday } from "../planner/schedule.ts";
import { contentsOf, laterOf, repeated } from "../planner/repeatTask.ts";
import { datesFor, once, RepeatEntry } from "../planner/RepeatEntry.tsx";
import { EntryEditor } from "../planner/EntryEditor.tsx";
import { usePendingUpload } from "../exercises/Demonstration.tsx";
import { minutesOf } from "./areas.ts";
import { planFrom } from "./routines.ts";
import { RoutineStart } from "./RoutineStart.tsx";
import { WorkoutFields } from "./WorkoutFields.tsx";
import {
  mayTakeWorkout,
  takesWorkout,
  workoutChanges,
  workoutFrom,
  workoutKind,
  workoutOf,
  type WorkoutDraft,
} from "./workout.ts";

const Conversion = lazy(() => import("./ConvertCapture.tsx"));

// The editor of an entry together with the workout in it, which are saved in
// one write.
export default function BlockEditor({
  entry,
  saved,
  items,
  change,
  putAll,
  addToday,
  cancel,
  remove,
  suggestArea,
  canShare,
  ...track
}: Track & {
  entry: Item;
  saved?: Item;
  // To add and remove no more than is meant.
  items: Item[];
  change: (entry: Item) => void;
  putAll: (items: Item[], changes: Rec[]) => Promise<boolean | undefined>;
  addToday: (entry: Item, changes: Rec[]) => void;
  cancel: () => void;
  remove: (later: Item[]) => void;
  suggestArea?: () => void;
  canShare?: boolean;
}) {
  const { records, media, upload, busy } = track;
  const [repeat, setRepeat] = useState(once);
  const repeats = (!entry.kind || entry.kind === "block") && !!entry.date;
  const repeating = repeats && repeat.frequency !== "Once";
  const spread = (item: Item) =>
    repeating
      ? repeated(item, datesFor(repeat, item.date), items)
      : { first: item, more: [] };
  const planned = spread(entry);
  const [convert, setConvert] = useState("");
  // The plan of an old block is not here until its day is.
  const history = useHistory(
    saved?.date ? period(["agenda"], saved.date) : null,
  );
  const plan = children(records, "plan").find(
    (p) => active(p) && p.body.entry === entry.id,
  );
  // Undefined until something is changed, and null to have no workout.
  const [draft, setDraft] = useState<WorkoutDraft | null>();
  // The routine that a new entry was started from.
  const [from, setFrom] = useState("");
  function startFrom(routine?: Rec<"routine">) {
    const before = children(records, "routine").find((r) => r.id === from);
    setFrom(routine?.id ?? "");
    // A title that was typed stays.
    const title =
      entry.title.trim() && entry.title !== before?.body.title
        ? entry.title
        : (routine?.body.title ?? "");
    if (!routine) {
      setDraft(undefined);
      return change({
        ...entry,
        title,
        area: "Planner",
        kind: undefined,
        timing: undefined,
      });
    }
    const item: Item = {
      ...entry,
      title,
      area: routine.body.area,
      kind: "block",
    };
    const made = planFrom(routine, records, item);
    setDraft(workoutFrom(routine, records, item, workoutKind(item, made)));
    change({ ...item, timing: { minutes: minutesOf(made.body.steps) } });
  }
  const files = usePendingUpload(upload);
  const [problem, setProblem] = useState("");
  const [ids] = useState<Ids>({});
  const shown =
    draft === undefined ? (plan ? workoutOf(entry, plan) : null) : draft;
  const offered = !!draft || takesWorkout(entry, plan);
  const isBlock = !!entry.kind && entry.kind !== "goal";
  const visible = isBlock && offered;
  const changesFor = (item: Item): Rec[] => {
    if (!visible || draft === undefined) return [];
    if (draft) return workoutChanges(draft, records, item, plan);
    return plan ? [{ ...plan, archived: true }] : [];
  };
  const saveWith =
    (save: (entry: Item, changes: Rec[]) => void) => (typed: Item) => {
      const today = save === addToday;
      // The day that it moves to is the day of its workout too.
      const item = today ? typed : spread(typed).first;
      try {
        files.check();
      } catch (e: any) {
        return setProblem(e.message);
      }
      setProblem("");
      withIds(ids, () => save(item, changesFor(today ? onToday(item) : item)));
    };
  const workout = (
    <WorkoutFields
      item={entry}
      plan={plan}
      records={records}
      draft={shown}
      media={media}
      upload={files.upload}
      change={(next) => {
        setDraft(next);
        // Where its details, Health and Progress look for a workout.
        if (next && entry.area === "Planner")
          change({ ...entry, area: "Health" });
      }}
    />
  );
  if (convert)
    return (
      <Conversion
        {...track}
        capture={entry}
        kind={convert}
        cancel={() => setConvert("")}
        save={(changes) => putAll([{ ...entry, removed: day() }], changes)}
      />
    );
  return (
    <EntryEditor
      {...{ entry, saved, change, busy, cancel, suggestArea, canShare }}
      repeating={repeating}
      save={saveWith((item, changes) => {
        const { more } = spread(item);
        void putAll(
          [item, ...more],
          [...changes, ...contentsOf(more, item, changes, records)],
        );
      })}
      later={saved ? laterOf(saved, items).length : 0}
      remove={(all) => remove(all && saved ? laterOf(saved, items) : [])}
      addToday={saveWith(addToday)}
      addWorkout={
        !visible && mayTakeWorkout(entry, plan)
          ? () => {
              flushSync(() => change({ ...entry, area: "Health" }));
              document.querySelector<HTMLElement>(".workout select")?.focus();
            }
          : undefined
      }
      start={<RoutineStart records={records} chosen={from} pick={startFrom} />}
      repeat={
        repeats && (
          <RepeatEntry
            start={entry.date}
            repeat={repeat}
            first={planned.first.date}
            added={planned.more.length}
            saved={!!saved}
            change={setRepeat}
          />
        )
      }
    >
      {saved?.area === "Inbox" && entry.area === "Inbox" && !entry.kind && (
        <details>
          <summary>Convert capture</summary>
          <p>Saving the new record moves this capture to Deleted entries.</p>
          {["Topic", "Recipe", "Job"].map((kind) => (
            <button
              disabled={busy || !entry.title.trim()}
              key={kind}
              type="button"
              onClick={() => setConvert(kind)}
            >
              Convert to {kind.toLowerCase()}
            </button>
          ))}
        </details>
      )}
      {visible && (
        <Loaded {...history}>
          {from ? (
            <details
              className="options"
              // A closed field cannot say why it stops the form.
              onInvalidCapture={(e) => (e.currentTarget.open = true)}
            >
              <summary>
                Exercises <small>{shown?.rows.length ?? 0}</small>
              </summary>
              {workout}
            </details>
          ) : (
            workout
          )}
          {problem && <p role="alert">{problem}</p>}
        </Loaded>
      )}
    </EntryEditor>
  );
}
