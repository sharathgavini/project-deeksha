import type { ReactNode } from "react";
import { nutrients } from "../../../src/contracts/nutrition.ts";
import { Figures, Known } from "../nutrition/FoodParts.tsx";
import type { Open } from "../nutrition/foodPanel.ts";
import { nutrientNames, valueText, type dayFood } from "../nutrition/intake.ts";

const ml = (v: number) => v + " ml";

export function DayTotals({
  food,
  open,
}: {
  food: ReturnType<typeof dayFood>;
  open: (panel: Open) => void;
}) {
  const target = food.target?.body;
  return (
    <section aria-label="Day totals">
      <div className="bar">
        <h3>Day totals</h3>
        <button aria-haspopup="dialog" onClick={() => open({ name: "intake" })}>
          {target ? "Change targets" : "Set targets"}
        </button>
      </div>
      <Figures
        name="Day totals"
        heads={["Target", "Planned", "Eaten"]}
        rows={[
          ...nutrients.map((n): [string, ReactNode[]] => [
            nutrientNames[n],
            [
              target && target[n] !== null
                ? valueText(n, target[n])
                : "Not set",
              <Known sum={food.planned[n]} text={(v) => valueText(n, v)} />,
              <Known sum={food.eaten[n]} text={(v) => valueText(n, v)} />,
            ],
          ]),
          [
            "Drinks",
            [
              target && target.water !== null ? ml(target.water) : "Not set",
              "None",
              <Known sum={food.water} text={ml} />,
            ],
          ],
        ]}
      />
      <p className="note">
        Missing counts entries without that value. They are never added as zero.
      </p>
    </section>
  );
}
