import type { Home, Shared } from "../../../src/contracts/household.ts";
import type { Track } from "../../shared/records.ts";
import { looksMeaty } from "../../shared/ingredients.ts";
import { VegDot } from "../../ui/VegDot.tsx";
import { whenOf } from "./buying.ts";
import { covered, groceries, needText, tickId } from "./groceryLines.ts";
import { sharedOf } from "./meals.ts";

const whenNote = {
  none: "",
  day: " · Buy that morning",
  sunday: " · Buy on the Sunday before",
};
export function Groceries({
  home,
  week,
  tick,
  records,
}: Track & { home: Home; week: string }) {
  const lines = groceries(home, week);
  const ticks = new Map(sharedOf(home, "tick").map((t) => [t.id, t]));
  const of = (key: string) => ticks.get(key) as Shared<"tick"> | undefined;
  const got = lines.filter((l) => covered(l, of(tickId(week, l))?.body));
  if (!lines.length)
    return <p>Plan meals for this week and their ingredients add up here.</p>;
  return (
    <section className="groceries" aria-label="Grocery list">
      <p role="status">
        {got.length} of {lines.length} bought
      </p>
      <ul>
        {lines.map((line) => {
          const id = tickId(week, line);
          const last = of(id);
          const done = got.includes(line);
          const by =
            last?.author !== home.me &&
            home.members.find((m) => m.id === last?.author)?.name;
          return (
            <li key={id}>
              <label>
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() =>
                    tick(id, {
                      week,
                      done: !done,
                      quantity: line.quantity,
                      unknown: line.unknown,
                    })
                  }
                />
                <span>
                  <span className="name">{line.name}</span>
                  {looksMeaty(line.name) && <VegDot veg={false} />}
                  <small>
                    {line.dishes.join(", ")}
                    {!done && whenNote[whenOf(line.name, home, records, false)]}
                    {done && by && " · Bought by " + by}
                    {!done &&
                      last?.body.done &&
                      " · More needed than the " +
                        needText({ ...last.body, unit: line.unit }) +
                        " bought"}
                  </small>
                </span>
                <b>{needText(line)}</b>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="note">
        Amounts cover both portions of every shared meal. Units that do not
        convert exactly, such as cups and grams, stay on separate lines. Private
        meals are not included.
      </p>
    </section>
  );
}
