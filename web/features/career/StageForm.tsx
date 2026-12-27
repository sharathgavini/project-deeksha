import { stages } from "../../../src/contracts/career.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { Long, Pick, RecordForm, Text } from "../../ui/RecordForm.tsx";
import { newId } from "../../shared/newId.ts";

export function StageForm({
  application,
  edit,
  busy,
  error,
  save,
  back,
}: Track & {
  application: string;
  edit?: Rec<"stage">;
  back: () => void;
}) {
  return (
    <RecordForm
      title={edit ? "Edit stage" : "Add stage"}
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) =>
        save(
          [
            {
              kind: "stage",
              id: edit?.id ?? newId("stage"),
              parent: application,
              archived: edit?.archived ?? false,
              body: {
                stage: v("stage") as (typeof stages)[number],
                day: v("day"),
                note: v("note"),
              },
            },
          ],
          back,
        )
      }
    >
      <Pick
        label="Stage"
        name="stage"
        value={edit?.body.stage}
        options={stages}
      />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={edit?.body.day ?? day()}
        required
      />
      <Long label="Note" name="note" value={edit?.body.note} />
    </RecordForm>
  );
}
