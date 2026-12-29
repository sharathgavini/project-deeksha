import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { period, useHistory } from "../../shared/history.ts";
import { withIds, type Ids } from "../../shared/newId.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { onToday } from "../planner/schedule.ts";
import { EntryEditor } from "../planner/EntryEditor.tsx";
import { usePendingUpload } from "../exercises/Demonstration.tsx";
import { WorkoutFields } from "./WorkoutFields.tsx";
import {
  takesWorkout,
  workoutChanges,
  workoutOf,
  type WorkoutDraft,
} from "./workout.ts";

// The editor of an entry together with the workout in it, which are saved in
// one write.
export default function BlockEditor({
  entry,
  saved,
  change,
  records,
  media,
  upload,
  busy,
  put,
  addToday,
  cancel,
  remove,
  suggestArea,
  canShare,
}: Pick<Track, "records" | "media" | "upload" | "busy"> & {
  entry: Item;
  saved?: Item;
  change: (entry: Item) => void;
  put: (entry: Item, changes: Rec[]) => void;
  addToday: (entry: Item, changes: Rec[]) => void;
  cancel: () => void;
  remove: () => void;
  suggestArea?: () => void;
  canShare?: boolean;
}) {
  // The plan of an old block is not here until its day is.
  const history = useHistory(
    saved?.date ? period(["agenda"], saved.date) : null,
  );
  const plan = children(records, "plan").find(
    (p) => active(p) && p.body.entry === entry.id,
  );
  // Undefined until something is changed, and null to have no workout.
  const [draft, setDraft] = useState<WorkoutDraft | null>();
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
    (save: (entry: Item, changes: Rec[]) => void) => (item: Item) => {
      try {
        files.check();
      } catch (e: any) {
        return setProblem(e.message);
      }
      setProblem("");
      withIds(ids, () =>
        save(item, changesFor(save === addToday ? onToday(item) : item)),
      );
    };
  return (
    <EntryEditor
      {...{ entry, saved, change, busy, cancel, remove, suggestArea, canShare }}
      save={saveWith(put)}
      addToday={saveWith(addToday)}
    >
      {visible && (
        <Loaded {...history}>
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
          {problem && <p role="alert">{problem}</p>}
        </Loaded>
      )}
    </EntryEditor>
  );
}
