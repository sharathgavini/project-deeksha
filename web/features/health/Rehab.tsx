import { day, shift, shortDate } from "../../shared/dates.ts";
import { children } from "../../shared/records.ts";
import { Removed } from "../../ui/RecordForm.tsx";
import { Exercises } from "./Exercises.tsx";
import { Table } from "./RecordTable.tsx";
import { label, latest, type Props } from "./healthView.ts";
import { adherence } from "./sessions.ts";

export function Rehab(props: Props) {
  const { records, items, busy, save, open } = props;
  return (
    <>
      <section aria-label="Adherence">
        <h3>Prescribed exercises</h3>
        <dl>
          {[7, 28].map((days) => {
            const c = adherence(records, items, shift(day(), 1 - days), day());
            return (
              <div key={days}>
                <dt>Last {days} days</dt>
                <dd>
                  {c.prescribed
                    ? [
                        `${c.done} of ${c.prescribed} done`,
                        c.partial && c.partial + " partly done",
                        c.skipped && c.skipped + " skipped",
                        c.unlogged && c.unlogged + " not logged",
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : "Nothing prescribed"}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
      <Exercises {...props} category="Rehab" />
      <section aria-label="Symptoms">
        <div className="bar sectionBar">
          <h3>Symptoms</h3>
          <button
            aria-haspopup="dialog"
            onClick={() => open({ kind: "symptom" })}
          >
            + Log symptom
          </button>
        </div>
        <Table
          name="Symptoms"
          heads={["Symptom", "Severity", "When", "Time"]}
          empty="Symptoms you log appear here."
          rows={latest(records, "symptom").map((r) => ({
            id: r.id,
            open: () => open({ kind: "symptom", id: r.id }),
            title: r.body.area + " · " + r.body.type,
            detail: [shortDate(r.body.day), r.body.note]
              .filter(Boolean)
              .join(" · "),
            cells: [
              r.body.severity === null
                ? "Not rated"
                : r.body.severity + " of 10",
              r.body.when || "Not given",
              r.body.time || "",
            ],
          }))}
        />
        <Removed
          items={children(records, "symptom")}
          busy={busy}
          label={label}
          restore={(r) => save([r])}
        />
      </section>
    </>
  );
}
