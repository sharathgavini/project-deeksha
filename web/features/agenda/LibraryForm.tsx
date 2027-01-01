import { useState } from "react";
import {
  bodyAreas,
  type BodyArea,
  type Demo,
} from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { Long, RecordForm, Text, numberOrNull } from "../../ui/RecordForm.tsx";
import {
  CategoryPick,
  DemoPick,
  candidate,
  usePendingUpload,
} from "../exercises/Demonstration.tsx";
import { categoryFor } from "../exercises/suggestCategory.ts";
import { newId } from "../../shared/newId.ts";

export function LibraryForm({
  item,
  media,
  upload,
  busy,
  error,
  save,
  back,
}: Track & { item?: Rec<"library">; back: () => void }) {
  const b = item?.body;
  const [title, setTitle] = useState(b?.title ?? "");
  const [chosen, setCategory] = useState(b?.category);
  const [picked, pick] = useState<Demo>();
  const category = chosen ?? categoryFor(title);
  const demo = category ? candidate(title, b ?? {}, picked) : "";
  const unsaved = !!demo && demo !== b?.demo;
  const files = usePendingUpload(upload);
  const form = (
    <RecordForm
      title={item ? "Edit library item" : "New library item"}
      busy={busy}
      error={error}
      cancel={back}
      action={unsaved ? "Use animation & save" : "Save"}
      extra={
        unsaved && (
          <button name="without" value="1" disabled={busy}>
            Save without animation
          </button>
        )
      }
      submit={(v) => {
        files.check();
        save(
          [
            {
              kind: "library",
              id: item?.id ?? newId("library"),
              parent: null,
              archived: item?.archived ?? false,
              body: {
                title: v("title"),
                instructions: v("instructions"),
                link: v("link"),
                amount: v("amount"),
                minutes: numberOrNull(v("minutes")),
                category,
                demo: !category ? b?.demo : v("without") ? "" : demo,
                ...(category &&
                  v("bodyArea") && { bodyArea: v("bodyArea") as BodyArea }),
                equipment: v("equipment"),
              },
            },
          ],
          back,
        );
      }}
    >
      <Text
        label="Name"
        name="title"
        value={b?.title}
        onChange={(e) => setTitle(e.target.value)}
        required
        pattern=".*\S.*"
      />
      <input type="hidden" value={"" + picked} />
      <CategoryPick value={category} change={setCategory} />
      {category && (
        <DemoPick
          title={title}
          saved={b ?? {}}
          picked={picked}
          pick={(next) => {
            pick(next);
            // Keep the category that offered it if the name changes.
            setCategory(category);
          }}
          media={media}
          upload={files.upload}
        />
      )}
      {category && (
        <Field label="Body area">
          <select name="bodyArea" defaultValue={b?.bodyArea}>
            <option value="">Not set</option>
            {bodyAreas.map((area) => (
              <option key={area}>{area}</option>
            ))}
          </select>
        </Field>
      )}
      <Text label="Equipment" name="equipment" value={b?.equipment} />
      <Text label="Usual quantity" name="amount" value={b?.amount} />
      <Text
        label="Usual minutes"
        name="minutes"
        type="number"
        min="1"
        max="1440"
        value={b?.minutes}
      />
      <Text
        label="Resource link"
        name="link"
        type="url"
        pattern="https?://.+"
        maxLength={2000}
        value={b?.link}
      />
      <Long
        label={
          category === "Rehab" ? "Prescribed instructions" : "Instructions"
        }
        name="instructions"
        value={b?.instructions}
      />
    </RecordForm>
  );
  return (
    // Enter in a field would press "Use animation & save", which only the
    // person does for a demonstration that they have not picked.
    <div
      style={{ display: "contents" }}
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          unsaved &&
          picked === undefined &&
          e.target instanceof HTMLInputElement
        )
          e.preventDefault();
      }}
    >
      {form}
    </div>
  );
}
