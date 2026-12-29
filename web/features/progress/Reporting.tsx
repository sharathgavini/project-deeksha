import { useState } from "react";
import { measures, type Measure } from "../../../src/contracts/progress.ts";
import {
  maxTarget,
  type Restore,
  type RestorePage,
} from "../../../src/contracts/reporting.ts";
import { shift, shortDate } from "../../shared/dates.ts";
import { downloadFile } from "../../shared/download.ts";
import type { Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { RecordForm, Text } from "../../ui/RecordForm.tsx";
import { format, metrics } from "./progressMetrics.ts";
import { pagesOf } from "./importPages.ts";
import type { WeekProgress } from "./weekProgress.ts";

type Props = Pick<Track, "busy" | "save" | "error"> & {
  progress: WeekProgress;
  restore: Restore;
  revision: number;
};
export default function Reporting({
  progress,
  busy,
  save,
  error,
  restore,
  revision,
}: Props) {
  const {
    week,
    weeklyTarget,
    weeklyNote: { targets },
    r,
  } = progress;
  const [edit, show] = useState(false);
  const close = () => show(false);
  const exercise = weeklyTarget?.body.exercise || r.lift?.item || "";
  const title = shortDate(week) + " – " + shortDate(shift(week, 6));
  return (
    <section className="reporting">
      <div className="pg-flex">
        <h3>Weekly targets</h3>
        <button onClick={() => show(true)}>
          {targets.length ? "Edit targets" : "Set weekly targets"}
        </button>
      </div>
      {targets.length > 0 && (
        <>
          <p>{title} · actual / target</p>
          {targets.map((t) => (
            <div key={t.metric}>
              <div className="pg-flex">
                <b>
                  {metrics[t.metric].name}{" "}
                  {t.exercise &&
                    r.lifts.find((l) => l.item === t.exercise)?.title}
                </b>
                <span>
                  {t.actual === null
                    ? "Not logged"
                    : format(t.metric, t.actual)}{" "}
                  / {format(t.metric, t.target)}
                </span>
              </div>
              <p>{t.coverage}</p>
            </div>
          ))}
          <button
            onClick={() =>
              downloadFile(
                "weekly-targets-" + week + ".csv",
                [
                  "monday,metric,actual,target,unit",
                  ...targets.map((t) =>
                    [week, t.metric, t.actual, t.target, t.unit].join(","),
                  ),
                ].join("\r\n"),
                "text/csv",
              )
            }
          >
            Export targets CSV
          </button>
        </>
      )}
      {edit && (
        <Drawer title="Weekly targets" subtitle={title} onClose={close}>
          <RecordForm
            title="Weekly targets"
            heading={false}
            busy={busy}
            error={error}
            cancel={close}
            submit={(v) => {
              const next: Partial<Record<Measure, number>> = {};
              for (const k of measures) if (v(k) !== "") next[k] = Number(v(k));
              save(
                [
                  {
                    kind: "weeklyTarget",
                    id: "weeklyTarget-" + week,
                    archived: false,
                    parent: null,
                    body: {
                      day: week,
                      targets: next,
                      exercise: next.strength === undefined ? "" : exercise,
                    },
                  },
                ],
                close,
              );
            }}
          >
            <p>
              Use the same units as Progress. Clear a value to remove its target
              for this week.
            </p>
            {measures
              .filter((m) => m !== "strength" || exercise)
              .map((m) => {
                const { unit, name, measure } = metrics[m];
                return (
                  <Text
                    key={m}
                    type="number"
                    min="0"
                    step={m === "career" ? "1" : "any"}
                    max={String(maxTarget(m))}
                    name={m}
                    label={[
                      name,
                      m === "strength"
                        ? r.lifts.find((l) => l.item === exercise)?.title
                        : measure,
                      unit,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    value={String(weeklyTarget?.body.targets[m] ?? "")}
                  />
                );
              })}
          </RecordForm>
        </Drawer>
      )}
      <RestoreFile restore={restore} revision={revision} busy={busy} />
    </section>
  );
}

function RestoreFile({
  restore,
  revision,
  busy,
}: {
  restore: Restore;
  revision: number;
  busy: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<{
    pages: RestorePage[];
    added: number;
    skipped: number;
    rev: number;
  }>();
  const [message, say] = useState("");
  const [refresh, setRefresh] = useState(false);
  async function processFile(input: File | RestorePage[]) {
    const apply = Array.isArray(input);
    let count = 0;
    let rev = apply ? preview!.rev : revision;
    setPreview(undefined);
    setPending(true);
    say("");
    try {
      if (!apply && input.size > 64 * 1024 * 1024)
        throw Error("Choose a JSON file up to 64 MB.");
      const pages = apply ? input : pagesOf(JSON.parse(await input.text()));
      let skipped = 0;
      for (const [i, page] of pages.entries()) {
        say(
          (apply ? "Importing" : "Checking") +
            " batch " +
            (i + 1) +
            " of " +
            pages.length,
        );
        const result = await restore({ rev, page, apply });
        rev = result.rev;
        count += result.added;
        skipped += result.skipped;
      }
      if (apply) {
        say(count + " rows restored. Reload to see the changes.");
        setRefresh(true);
      } else {
        setPreview({ pages, added: count, skipped, rev });
        say(
          count +
            " new rows · " +
            skipped +
            " already saved · " +
            pages.length +
            " batches.",
        );
      }
    } catch (e) {
      const reason =
        e instanceof SyntaxError
          ? "Invalid JSON."
          : e instanceof Error
            ? e.message
            : "Could not read the file.";
      say(
        reason +
          (apply
            ? " " +
              count +
              " rows confirmed. Reload and preview again before retrying."
            : " Nothing imported."),
      );
      if (apply) setRefresh(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <details>
      <summary>Import or restore data</summary>
      <p>
        Choose your own Today or Deeksha export. Preview checks the file against
        this account. Existing IDs stay unchanged. Removed and archived rows
        keep their status. Shared meals and files are excluded.
      </p>
      <label>
        JSON export
        <input
          disabled={busy || pending || refresh}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void processFile(file);
          }}
        />
      </label>
      <p role="status">{message}</p>
      {preview && preview.added > 0 && (
        <>
          <p>
            Each batch saves separately. Pause other edits until the import
            finishes. Back up your account before continuing.
          </p>
          <button
            disabled={busy || pending || revision !== preview.rev}
            onClick={() => void processFile(preview.pages)}
          >
            Confirm import
          </button>
          <button
            onClick={() => {
              setPreview(undefined);
              say("");
            }}
          >
            Cancel import
          </button>
          {revision !== preview.rev && <p>Account changed. Preview again.</p>}
        </>
      )}
      {refresh && (
        <button onClick={() => window.location.reload()}>Reload account</button>
      )}
    </details>
  );
}
