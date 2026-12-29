import { day, shortDate } from "../../shared/dates.ts";
import { children } from "../../shared/records.ts";
import { Loaded, Turns } from "../../ui/Loaded.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { Table } from "./RecordTable.tsx";
import { label, latest, type Props } from "./healthView.ts";
import { usePast } from "./pastRows.ts";
import { ftpOn, hours, intensity, speed } from "./rideFigures.ts";

export function Rides({ records, busy, save, open }: Props) {
  const ftps = latest(records, "ftp");
  const now = ftpOn(records, day());
  const { rows: rides, ...past } = usePast(records, "ride");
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
          rows={latest(rides, "ride").map((r) => {
            const { km, minutes, power, time, note } = r.body;
            const share = intensity(records, r.body);
            const pace = speed(r.body);
            return {
              id: r.id,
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
                  : power +
                    " W" +
                    (share === null ? "" : ` · ${share}% of FTP`),
              ],
            };
          })}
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
