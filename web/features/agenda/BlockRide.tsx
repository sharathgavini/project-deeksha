import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { againstTarget, rideText } from "../health/rideFigures.ts";
import type { Form } from "./opened.ts";

export function Ride({
  item,
  records,
  open,
  busy,
  save,
}: Pick<Track, "busy" | "save"> & {
  item: Item;
  records: Rec[];
  open: (form: Form) => void;
}) {
  const target = children(records, "rideTarget").find(
    (r) => active(r) && r.body.entry === item.id,
  );
  const rides = children(records, "ride").filter(
    (r) => active(r) && r.body.entry === item.id,
  );
  return (
    <section aria-label="Ride">
      <h3>Ride</h3>
      <p>Target: {target ? rideText(target.body) : "Not set"}</p>
      {target?.body.note && <p className="note">{target.body.note}</p>}
      {!rides.length && <p>Ridden: Not logged</p>}
      {rides.map((r) => {
        const change = target && againstTarget(r.body, target.body);
        return (
          <div key={r.id}>
            <p className="logged">Ridden: {rideText(r.body)}</p>
            {change && <p>Against target: {change}</p>}
            {r.body.note && <p className="note">{r.body.note}</p>}
          </div>
        );
      })}
      <div className="actions">
        <button onClick={() => open({ name: "ride" })}>
          {rides.length ? "Log another ride" : "Log ride"}
        </button>
        {rides.map((r) => (
          <button key={r.id} onClick={() => open({ name: "ride", record: r })}>
            Edit ride
          </button>
        ))}
        <button onClick={() => open({ name: "target", record: target })}>
          {target ? "Change target" : "Set target"}
        </button>
        {target && (
          <button
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  "Remove this target? Logged rides stay in history.",
                )
              )
                save([{ ...target, archived: true }]);
            }}
          >
            Remove ride target
          </button>
        )}
      </div>
    </section>
  );
}
