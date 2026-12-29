import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { Track } from "../../shared/records.ts";
import { RecordForm } from "../../ui/RecordForm.tsx";
import { usePendingUpload } from "../exercises/Demonstration.tsx";
import { WorkoutFields } from "./WorkoutFields.tsx";
import {
  newWorkout,
  workoutChanges,
  workoutKind,
  workoutOf,
  type WorkoutDraft,
} from "./workout.ts";

// The workout of a saved block, opened from its details.
export function WorkoutForm({
  item,
  plan,
  records,
  media,
  upload,
  busy,
  error,
  save,
  back,
}: Track & { item: Item; plan?: Rec<"plan">; back: () => void }) {
  const files = usePendingUpload(upload);
  const [draft, change] = useState<WorkoutDraft | null>(() => {
    if (plan) return workoutOf(item, plan);
    const kind = workoutKind(item);
    return kind ? newWorkout(kind) : null;
  });
  return (
    <RecordForm
      title={plan ? "Edit workout" : "Create workout"}
      busy={busy}
      error={error}
      cancel={back}
      extra={
        plan && (
          <button name="clear" value="1" formNoValidate disabled={busy}>
            Clear workout
          </button>
        )
      }
      submit={(v) => {
        if (!v("clear")) files.check();
        save(
          v("clear")
            ? [{ ...plan!, archived: true }]
            : workoutChanges(draft!, records, item, plan),
          back,
        );
      }}
    >
      <WorkoutFields
        {...{ item, plan, records, draft, change, media }}
        upload={files.upload}
        required
      />
    </RecordForm>
  );
}
