import type { GarminCyclingDay } from "../../../src/contracts/garmin.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { children } from "../../shared/records.ts";
import { Loaded, Turns } from "../../ui/Loaded.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { Table } from "./RecordTable.tsx";
import { label, latest, type Props } from "./healthView.ts";
import { usePast } from "./pastRows.ts";
import { ftpOn, hours, intensity, speed } from "./rideFigures.ts";

export function Rides({
  records,
  busy,
  save,
  open,
  garminRides = [],
}: Props & { garminRides?: GarminCyclingDay[] }) {
  const ftps = latest(records, "ftp");
  const now = ftpOn(records, day());
  const { rows: rides, ...past } = usePast(records, "ride");
  const manualRides = latest(rides, "ride");
  const manualDays = new Set(manualRides.map((r) => r.body.day));
  const syncedRows = [...garminRides]
    .filter((g) => !manualDays.has(g.day))
    .reverse()
    .map((g) => {
      const pace =
        g.km && g.minutes && g.minutes > 0
          ? Math.round((g.km / (g.minutes / 60)) * 10) / 10
          : null;
      return {
        id: "garmin-" + g.day,
        day: g.day,
        open: () => open({ kind: "ride" }),
        title: shortDate(g.day),
        detail: g.count > 1 ? `${g.count} rides` : "",
        cells: [
          g.km === null ? "No distance" : g.km + " km",
          g.minutes === null
            ? "No duration"
            : hours(g.minutes) + (pace === null ? "" : ` · ${pace} km/h`),
          "No power",
        ] as [string, string, string],
      };
    });
  const manualRows = manualRides.map((r) => {
    const { km, minutes, power, time, note } = r.body;
    const share = intensity(records, r.body);
    const pace = speed(r.body);
    return {
      id: r.id,
      day: r.body.day,
      open: () => open({ kind: "ride", id: r.id }),
      title: shortDate(r.body.day),
      detail: [time, note].filter(Boolean).join(" · "),
      cells: [
        km === null ? "No distance" : km + " km",
        minutes === null
          ? "No duration"
          : hours(minutes) + (pace === null ? "" : ` · ${pace} km/h`),
        power === null
          ? "No power"
          : power + " W" + (share === null ? "" : ` · ${share}% of FTP`),
      ] as [string, string, string],
    };
  });
  const mergedRows = [...manualRows, ...syncedRows].sort((a, b) =>
    b.day.localeCompare(a.day),
  );
  return (
    <>
      <div className="bar sectionBar">
        <h2>Rides</h2>
        <button aria-haspopup="dialog" onClick={() => open({ kind: "ride" })}>
          + Log ride
        </button>
        <button aria-haspopup="dialog" onClick={() => open({ kind: "ftp" })}>
          + Log FTP
        </button>
      </div>
      <Loaded {...past}>
        <Table
          name="Rides"
          heads={["Ride", "Distance", "Duration", "Average power"]}
          empty="Rides you log appear here."
          rows={mergedRows}
        />
        <Removed
          items={rides}
          busy={busy}
          label={label}
          restore={(r) => save([r])}
        />
      </Loaded>
      <Turns what="rides" {...past} />
      <section aria-label="FTP history">
        <div className="bar sectionBar">
          <h2>FTP {now === null ? "not logged" : now + " W"}</h2>
        </div>
        {ftps.map((r) => (
          <button
            className="card"
            key={r.id}
            aria-haspopup="dialog"
            onClick={() => open({ kind: "ftp", id: r.id })}
          >
            {r.body.watts} W
            <small>
              From {shortDate(r.body.day)}
              {r.body.note && " · " + r.body.note}
            </small>
          </button>
        ))}
        <Removed
          items={children(records, "ftp")}
          busy={busy}
          label={label}
          restore={(r) => save([r])}
        />
      </section>
    </>
  );
}
