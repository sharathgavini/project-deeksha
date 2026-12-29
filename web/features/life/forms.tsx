import { useState } from "react";
import { activities, safeMoves } from "../../../src/contracts/life.ts";
import type { Media } from "../../../src/contracts/media.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { children, type Track } from "../../shared/records.ts";
import { day } from "../../shared/dates.ts";
import { newId } from "../../shared/newId.ts";
import { Field } from "../../ui/Controls.tsx";
import {
  RecordForm,
  Text,
  Long,
  Pick,
  numberOrNull,
} from "../../ui/RecordForm.tsx";

export type LifeTrack = Track & { uploadFile: (file: File) => Promise<Media> };
type Props = LifeTrack & { close: () => void };
const numeric = { type: "number", step: "any", min: "0", max: "1000000000" };
const required = { required: true, pattern: ".*\\S.*" };
export function AssetForm({
  busy,
  error,
  records,
  close,
  save,
  uploadFile,
  row,
}: Props & { row?: Rec<"asset"> }) {
  const b = row?.body;
  const [files, setFiles] = useState(b?.files ?? []);
  const [pending, setPending] = useState(false);
  const [problem, fail] = useState("");
  const assets = children(records, "asset").filter((r) => r.id !== row?.id);
  const current = b?.moves.at(-1);
  return (
    <RecordForm
      title={row ? "Edit asset" : "New asset"}
      busy={busy || pending}
      error={problem || error}
      cancel={close}
      submit={(v) => {
        const id = row?.id ?? newId("asset");
        const moves = [...(b?.moves ?? [])],
          parent = v("parent"),
          on = v("moved");
        if (parent !== (current?.parent ?? "")) {
          if (!on || (current && on < current.day))
            return fail("Choose a move date on or after the previous move.");
          if (moves.length >= 50)
            return fail("This asset has reached its limit of 50 moves.");
          moves.push({ day: on, parent });
          if (
            !safeMoves([
              ...assets.map((a) => ({ id: a.id, moves: a.body.moves })),
              { id, moves },
            ])
          )
            return fail("A component cannot contain itself.");
        }
        save(
          [
            {
              kind: "asset",
              id,
              archived: false,
              parent: null,
              body: {
                title: v("title"),
                tag: v("tag"),
                owner: v("owner"),
                serial: v("serial"),
                condition: v("condition"),
                location: v("location"),
                price: v("price"),
                purchase: v("purchase"),
                warranty: v("warranty"),
                retired: v("retired"),
                moves,
                files,
                meter: numberOrNull(v("meter")),
                unit: v("unit"),
              },
            },
          ],
          close,
        );
      }}
    >
      <Text label="Asset name" name="title" value={b?.title} {...required} />
      <Text label="Tag" name="tag" value={b?.tag} />
      <Field label="Part of">
        <select name="parent" defaultValue={current?.parent ?? ""}>
          <option value="">Independent</option>
          {assets
            .filter((a) => !a.archived || a.id === current?.parent)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.body.title}
              </option>
            ))}
        </select>
      </Field>
      <Text
        label="Move date"
        type="date"
        name="moved"
        max={day()}
        value={day()}
      />
      <Text label="Current usage" name="meter" value={b?.meter} {...numeric} />
      <Text
        label="Usage unit"
        name="unit"
        value={b?.unit ?? "km"}
        readOnly={!!row && children(records, "service", row.id).length > 0}
        {...required}
      />
      {(
        [
          "owner",
          "location",
          "condition",
          "serial",
          "price",
          "purchase",
          "warranty",
          "retired",
        ] as const
      ).map((k, i) => (
        <Text
          key={k}
          label={
            [
              "Owner",
              "Location",
              "Condition",
              "Serial number",
              "Purchase price and currency",
              "Purchased on",
              "Warranty until",
              "Retired on",
            ][i]
          }
          name={k}
          type={i > 4 ? "date" : "text"}
          value={b?.[k]}
        />
      ))}
      <Field label="Private receipt or photo · PDF, JPEG or PNG up to 5 MB">
        <input
          type="file"
          disabled={pending || files.length >= 50}
          accept="image/jpeg,image/png,application/pdf"
          onChange={async (event) => {
            const f = event.target.files?.[0];
            if (!f) return;
            setPending(true);
            fail("");
            try {
              const saved = await uploadFile(f);
              setFiles((old) => [
                ...old.filter((x) => x.id !== saved.id),
                { id: saved.id, name: saved.name },
              ]);
            } catch (e) {
              fail((e as Error).message);
            } finally {
              setPending(false);
            }
          }}
        />
      </Field>
      <small>
        Uploads stay private in your account, even after removing a link.
      </small>
      {files.map((f) => (
        <p key={f.id}>
          {f.name}{" "}
          <button
            type="button"
            onClick={() => setFiles(files.filter((x) => x.id !== f.id))}
          >
            Unlink
          </button>
        </p>
      ))}
    </RecordForm>
  );
}

export function ServiceForm({
  asset,
  row,
  busy,
  error,
  save,
  close,
}: Props & { asset: Rec<"asset">; row?: Rec<"service"> }) {
  const b = row?.body;
  const [problem, fail] = useState("");
  return (
    <RecordForm
      title={"Service · " + asset.body.title}
      busy={busy}
      error={problem || error}
      cancel={close}
      submit={(v) => {
        const usage = numberOrNull(v("usage")),
          at = numberOrNull(v("at"));
        if (
          (v("next") && v("next") < v("day")) ||
          (at !== null && usage !== null && at <= usage)
        )
          return fail("The next service must follow this reading and date.");
        const changes: Rec[] = [
          {
            kind: "service",
            id: row?.id ?? newId("service"),
            parent: asset.id,
            archived: false,
            body: {
              title: v("title"),
              day: v("day"),
              usage,
              at,
              next: v("next"),
              note: v("note"),
            },
          },
        ];
        if (usage !== null && usage > (asset.body.meter ?? -1))
          changes.push({ ...asset, body: { ...asset.body, meter: usage } });
        save(changes, close);
      }}
    >
      <Text
        label="Service performed"
        name="title"
        value={b?.title}
        {...required}
      />
      <Text
        label="Service date"
        type="date"
        max={day()}
        name="day"
        required
        value={b?.day ?? day()}
      />
      <Text
        label={"Usage at service (" + asset.body.unit + ")"}
        name="usage"
        value={b ? b.usage : asset.body.meter}
        {...numeric}
      />
      <Text label="Next service date" name="next" type="date" value={b?.next} />
      <Text
        label={"Next service at (" + asset.body.unit + ")"}
        name="at"
        value={b?.at}
        {...numeric}
      />
      <Long label="Service notes" name="note" value={b?.note} />
    </RecordForm>
  );
}
export function DecisionForm({
  row,
  records,
  busy,
  error,
  save,
  close,
}: Props & { row?: Rec<"decision"> }) {
  const b = row?.body;
  return (
    <RecordForm
      title="Decision journal"
      busy={busy}
      error={error}
      cancel={close}
      submit={(v) =>
        save(
          [
            {
              kind: "decision",
              id: row?.id ?? newId("decision"),
              parent: null,
              archived: false,
              body: {
                title: v("title"),
                tag: v("tag"),
                day: v("day"),
                options: v("options"),
                reason: v("reason"),
                expected: v("expected"),
                actual: v("actual"),
                review: v("review"),
                asset: v("asset"),
                milestone: v("milestone"),
              },
            },
          ],
          close,
        )
      }
    >
      <Text label="Decision" name="title" value={b?.title} {...required} />
      <Text label="Tag" name="tag" value={b?.tag} />
      <Text
        label="Decided on"
        type="date"
        name="day"
        value={b?.day ?? day()}
        required
      />
      {(["options", "reason", "expected", "actual"] as const).map((k, i) => (
        <Long
          key={k}
          label={
            ["Alternatives", "Reasons", "Expected outcome", "Actual outcome"][i]
          }
          name={k}
          value={b?.[k]}
        />
      ))}
      <Text label="Review date" name="review" type="date" value={b?.review} />
      {(["asset", "milestone"] as const).map((k) => (
        <Field key={k} label={"Linked " + k}>
          <select name={k} defaultValue={b?.[k]}>
            <option value="">None</option>
            {children(records, k)
              .filter((x) => !x.archived || x.id === b?.[k])
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.kind === "asset"
                    ? x.body.title
                    : [
                        x.body.metric,
                        x.body.exercise,
                        x.body.target,
                        x.body.due,
                      ].join(" ")}
                </option>
              ))}
          </select>
        </Field>
      ))}
    </RecordForm>
  );
}
export function ProjectForm({
  row,
  busy,
  error,
  save,
  close,
}: Props & { row?: Rec<"project"> }) {
  const b = row?.body;
  return (
    <RecordForm
      title="Personal plan"
      busy={busy}
      error={error}
      cancel={close}
      submit={(v) =>
        save(
          [
            {
              kind: "project",
              id: row?.id ?? newId("project"),
              parent: null,
              archived: false,
              body: {
                title: v("title"),
                type: v("type") as (typeof activities)[number],
                tag: v("tag"),
                day: v("day"),
                details: v("details"),
                done: b?.done ?? false,
              },
            },
          ],
          close,
        )
      }
    >
      <Text label="Name" name="title" {...required} value={b?.title} />
      <Pick label="Type" name="type" options={activities} value={b?.type} />
      <Text label="Tag" name="tag" value={b?.tag} />
      <Text label="Due date" name="day" type="date" value={b?.day} />
      <Long label="Details" name="details" value={b?.details} />
    </RecordForm>
  );
}
