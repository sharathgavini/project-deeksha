import { day, shortDate } from "../../shared/dates.ts";
import { children } from "../../shared/records.ts";
import { Removed } from "../../ui/RecordForm.tsx";
import { Table } from "./RecordTable.tsx";
import { sleepAverage } from "./averages.ts";
import { label, latest, type Props } from "./healthView.ts";
import { hours } from "./rideFigures.ts";

export function Sleep({ records, busy, save, open }: Props) {
  const { minutes, nights } = sleepAverage(records, day());
  return (
    <>
      <div className="trainingBar">
        <button aria-haspopup="dialog" onClick={() => open({ kind: "sleep" })}>
          + Log sleep
        </button>
      </div>
      <p>
        {minutes === null
          ? "No nights recorded in the last 7 days."
          : `Average ${hours(minutes)} over ${nights} of the last 7 nights.`}
      </p>
      <Table
        name="Sleep"
        heads={["Morning", "Asleep", "In bed to up", "Quality"]}
        empty="Nights you log appear here."
        rows={latest(records, "sleep").map((r) => ({
          id: r.id,
          open: () => open({ kind: "sleep", id: r.id }),
          title: shortDate(r.body.day),
          detail: r.body.note,
          cells: [
            hours(r.body.minutes),
            r.body.bed || r.body.wake
              ? (r.body.bed || "?") + " – " + (r.body.wake || "?")
              : "Times not given",
            r.body.quality === null ? "Not rated" : r.body.quality + " of 5",
          ],
        }))}
      />
      <Removed
        items={children(records, "sleep")}
        busy={busy}
        label={label}
        restore={(r) => save([r])}
      />
    </>
  );
}
