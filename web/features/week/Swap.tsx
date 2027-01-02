import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import { weekday } from "../../shared/dates.ts";
import { Field } from "../../ui/Controls.tsx";

export function Swap({
  item,
  others,
  swapWith,
}: {
  item: Item;
  others: Item[];
  swapWith: (id: string) => void;
}) {
  const [other, choose] = useState("");
  return (
    <div className="swapRow">
      <Field label={"Swap " + item.title + " with"}>
        <select
          autoFocus
          value={other}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Choose a block</option>
          {others.map((o) => (
            <option key={o.id} value={o.id}>
              {weekday(o.date, "short")} {o.time} · {o.title}
            </option>
          ))}
        </select>
      </Field>
      <button disabled={!other} onClick={() => swapWith(other)}>
        Swap times
      </button>
    </div>
  );
}
