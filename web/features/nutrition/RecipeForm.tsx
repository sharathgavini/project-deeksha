import { useState } from "react";
import { looksMeaty } from "../../shared/ingredients.ts";
import { Field } from "../../ui/Controls.tsx";
import { Long, RecordForm, Text, numberOrNull } from "../../ui/RecordForm.tsx";
import { VegPick, vegPart, vegText, type Veg } from "../../ui/VegPick.tsx";
import { make, type FormProps } from "../../ui/recordForms.tsx";
import { ItemFields, itemFrom, totalText, typed } from "./ItemFields.tsx";
import { total } from "./intake.ts";

export function RecipeForm({
  record,
  capture,
  media,
  upload,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"recipe"> & { capture?: { title: string; note: string } }) {
  const b = record?.body;
  const [rows, set] = useState(() =>
    (b?.items ?? [undefined]).map((i) => ({
      key: crypto.randomUUID(),
      value: typed(i),
    })),
  );
  const [clip, setClip] = useState(b?.clip ?? "");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const items = rows.map((r) => itemFrom(r.value));
  const [veg, setVeg] = useState(vegText(b?.veg));
  const [vegChosen, sure] = useState(false);
  const shownVeg =
    veg || (!vegChosen && items.some((i) => looksMeaty(i.name)) ? "no" : "");
  return (
    <RecordForm
      title={record ? "Edit recipe" : "New recipe"}
      busy={busy || sending}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "recipe",
              {
                title: v("title"),
                servings: Number(v("servings")),
                prep: numberOrNull(v("prep")),
                cook: numberOrNull(v("cook")),
                items,
                steps: v("steps"),
                diet: v("diet"),
                storage: v("storage"),
                link: v("link"),
                clip,
                ...vegPart(v("veg")),
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <Text
        label="Recipe name"
        name="title"
        value={b?.title ?? capture?.title}
        required
        pattern=".*\S.*"
      />
      <Text
        label="Servings it makes"
        name="servings"
        type="number"
        inputMode="decimal"
        min="0.05"
        max="100"
        step="any"
        value={b?.servings ?? 1}
        required
      />
      <Text
        label="Prep (minutes)"
        name="prep"
        type="number"
        min="1"
        max="1440"
        value={b?.prep}
      />
      <Text
        label="Cook (minutes)"
        name="cook"
        type="number"
        min="1"
        max="1440"
        value={b?.cook}
      />
      {rows.map((r, i) => (
        <ItemFields
          key={r.key}
          title={"Ingredient " + (i + 1)}
          value={r.value}
          change={(value) =>
            set(rows.map((x) => (x.key === r.key ? { ...x, value } : x)))
          }
          remove={
            rows.length > 1
              ? () => set(rows.filter((x) => x.key !== r.key))
              : undefined
          }
        />
      ))}
      <div className="actions">
        <button
          type="button"
          disabled={rows.length >= 50}
          onClick={() =>
            set([...rows, { key: crypto.randomUUID(), value: typed() }])
          }
        >
          + Add ingredient
        </button>
      </div>
      <p role="status">Whole recipe: {totalText(total(items))}</p>
      <Long
        label="Instructions"
        name="steps"
        value={b?.steps ?? capture?.note}
      />
      <VegPick
        name="veg"
        value={shownVeg}
        onChange={(e) => {
          setVeg(e.target.value as Veg);
          sure(true);
        }}
      />
      <Text label="Dietary preferences" name="diet" value={b?.diet} />
      <Long label="Storage" name="storage" value={b?.storage} />
      <Text
        label="Recipe link"
        name="link"
        type="url"
        pattern="https?://.+"
        maxLength={2000}
        value={b?.link}
      />
      <div className="clip">
        <Field label="Short clip (GIF, WebP, MP4 or WebM, private to you)">
          <input
            type="file"
            accept="image/gif,image/webp,video/mp4,video/webm"
            disabled={sending}
            onChange={async (e) => {
              const [file] = e.target.files ?? [];
              if (!file) return;
              setProblem("");
              setSending(true);
              try {
                setClip(`file:${(await upload(file)).id}`);
              } catch (reason: any) {
                setProblem(reason.message);
              } finally {
                setSending(false);
              }
            }}
          />
        </Field>
        {problem && <p role="alert">{problem}</p>}
        {clip && (
          <div className="actions">
            <span>
              {media.find((m) => "file:" + m.id === clip)?.name ?? "Upload"}
            </span>
            <button type="button" onClick={() => setClip("")}>
              Remove clip
            </button>
          </div>
        )}
      </div>
    </RecordForm>
  );
}
