import { useEffect, useRef, useState } from "react";
import { buyingId, type Got } from "../../../src/contracts/buying.ts";
import { day, monday, shift } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { VegDot } from "../nutrition/VegDot.tsx";
import { looksMeaty } from "../../shared/ingredients.ts";
import { needText } from "./groceryLines.ts";
import { ownBuying, toBuy, type Need } from "./buying.ts";
import "../../ui/records.css";
import "./household.css";

// What to get on this day, on top of the agenda. A tick here is the tick of the
// grocery line.
export default function ToBuy({
  date,
  home,
  records,
  busy,
  save,
  tick,
}: Track & { date: string }) {
  // What was ticked here stays in sight, so that a wrong tap can be taken back.
  const [here, keep] = useState<string[]>([]);
  // Of the meals of only this person. Saved together once nothing else saves.
  const [taps, tap] = useState<Record<string, Got[string] | null>>({});
  const latest = useRef({ save, records });
  useEffect(() => {
    latest.current = { save, records };
  });
  useEffect(() => {
    if (busy || !Object.keys(taps).length) return;
    const { save, records } = latest.current;
    const { when = {}, got = {} } = ownBuying(records) ?? {};
    const since = shift(monday(day()), -14);
    const next = Object.fromEntries(
      Object.entries({ ...got, ...taps }).filter(
        ([id, amount]) => amount && id >= since,
      ),
    ) as Got;
    void save([
      {
        ...{ kind: "buying", id: buyingId, parent: null, archived: false },
        body: { when, got: next },
      },
    ]).then(
      (done) =>
        done !== undefined &&
        tap((now) =>
          Object.fromEntries(
            Object.entries(now).filter(([id, a]) => a !== taps[id]),
          ),
        ),
    );
  }, [taps, busy]);
  const place = (n: Need) => (n.own ? "own" : "") + n.id + n.ahead;
  const needs = toBuy(home, records, date, day())
    .map((n) => ({
      ...n,
      done: n.own && n.id in taps ? !!taps[n.id] : n.done,
    }))
    .filter((n) => !n.done || here.includes(place(n)));
  if (!needs.length) return null;
  const change = (n: Need) => {
    keep([...here, place(n)]);
    const to = n.done ? n.before : n.bought;
    if (n.own) tap({ ...taps, [n.id]: to ?? null });
    else
      tick(n.id, {
        week: n.week,
        done: !!to,
        ...(to ?? { quantity: n.bought.quantity, unknown: n.bought.unknown }),
      });
  };
  return (
    <div className="career">
      <section className="groceries toBuy" aria-label="To buy">
        <h2>To buy</h2>
        <ul>
          {needs.map((n) => (
            <li key={place(n)}>
              <label>
                <input
                  type="checkbox"
                  checked={n.done}
                  onChange={() => change(n)}
                />
                <span>
                  <span className="name">{n.line.name}</span>
                  {looksMeaty(n.line.name) && <VegDot veg={false} />}
                  <small>
                    {[
                      n.ahead && "For the week from tomorrow",
                      n.line.dishes.join(", "),
                      n.own && "Just me",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                <b>{needText(n.done ? n.line : { ...n.line, ...n })}</b>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
