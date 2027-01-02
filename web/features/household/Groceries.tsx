import { useState } from "react";
import { buyingId, whens, type When } from "../../../src/contracts/buying.ts";
import type { Home, Shared } from "../../../src/contracts/household.ts";
import { looksMeaty, nameKey } from "../../shared/ingredients.ts";
import type { Track } from "../../shared/records.ts";
import { VegDot } from "../nutrition/VegDot.tsx";
import { sharedWhen, whenOf } from "./buying.ts";
import { covered, groceries, needText, tickId } from "./groceryLines.ts";
import { sharedOf } from "./meals.ts";

const whenNote: Record<When, string> = {
  none: "",
  day: " · Buy that morning",
  sunday: " · Buy on the Sunday before",
  pantry: " · Have at home",
};
const whenLabels: Record<When, string> = {
  none: "No reminder",
  day: "That morning",
  sunday: "Sunday before",
  pantry: "Have at home",
};
export function Groceries({
  home,
  week,
  tick,
  share,
  busy,
  records,
}: Track & { home: Home; week: string }) {
  const lines = groceries(home, week);
  const ticks = new Map(sharedOf(home, "tick").map((t) => [t.id, t]));
  const of = (key: string) => ticks.get(key) as Shared<"tick"> | undefined;
  const got = lines.filter((l) => covered(l, of(tickId(week, l))?.body));
  const setWhen = (name: string, next: When) =>
    share([
      {
        kind: "buy",
        id: buyingId,
        archived: false,
        body: { when: { ...sharedWhen(home), [nameKey(name)]: next } },
      },
    ]);
  const todo = lines.filter(
    (l) =>
      !got.includes(l) && whenOf(l.name, home, records, false) !== "pantry",
  );
  const [copied, setCopied] = useState(false);
  const copyList = () => {
    if (!todo.length) return;
    const text = todo.map((l) => `- ${l.name} · ${needText(l)}`).join("\n");
    void navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };
  if (!lines.length)
    return <p>Plan meals for this week and their ingredients add up here.</p>;
  return (
    <section className="groceries" aria-label="Grocery list">
      <div className="bar">
        <p role="status">
          {got.length} of {lines.length} bought
        </p>
        <button type="button" disabled={!todo.length} onClick={copyList}>
          {copied ? "Copied" : "Copy list"}
        </button>
      </div>
      <ul>
        {lines.map((line) => {
          const id = tickId(week, line);
          const last = of(id);
          const done = got.includes(line);
          const timing = whenOf(line.name, home, records, false);
          const by =
            last?.author !== home.me &&
            home.members.find((m) => m.id === last?.author)?.name;
          return (
            <li key={id} className={timing === "pantry" ? "pantry" : undefined}>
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
                    {!done && whenNote[timing]}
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
              <select
                className="groceryWhen"
                aria-label={"When to buy " + line.name}
                disabled={busy}
                value={timing}
                onChange={(e) => setWhen(line.name, e.target.value as When)}
              >
                {whens.map((w) => (
                  <option key={w} value={w}>
                    {whenLabels[w]}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
      <p className="note">
        Amounts cover both portions of every shared meal. Units that do not
        convert exactly, such as cups and grams, stay on separate lines. Private
        meals are not included.
      </p>
      {(() => {
        const counts = new Map<string, number>();
        for (const d of sharedOf(home, "dish"))
          if (!d.archived)
            for (const item of d.body.items) {
              const key = nameKey(item.name);
              if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
            }
        const top = [...counts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8);
        if (!top.length) return null;
        return (
          <details>
            <summary>Frequently planned ({top.length})</summary>
            <p className="note">
              {top.map(([name, n]) => `${name} (${n})`).join(" · ")}
            </p>
          </details>
        );
      })()}
    </section>
  );
}
