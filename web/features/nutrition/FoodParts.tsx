// Pieces the food screens share.
import type { ReactNode } from "react";
import { nutrients, type Eaten } from "../../../src/contracts/nutrition.ts";
import { plural } from "../../shared/plural.ts";
import {
  compare,
  nutrientNames,
  valueText,
  type Sum,
  type Total,
} from "./intake.ts";
import { amountText } from "./portions.ts";
import "./nutrition.css";

export const portionText = (n: number) => plural(n, "portion");

export function Known({
  sum,
  text,
}: {
  sum: Sum;
  text: (value: number) => string;
}) {
  if (sum.value === null) return sum.missing ? "Unknown" : "None";
  return (
    <>
      {text(sum.value)}
      {sum.missing > 0 && <small>{sum.missing} missing</small>}
    </>
  );
}
export function Figures({
  name,
  heads,
  rows,
}: {
  name: string;
  heads: string[];
  rows: [string, ReactNode[]][];
}) {
  return (
    <table className="figures" aria-label={name}>
      <thead>
        <tr>
          <td />
          {heads.map((h) => (
            <th scope="col" key={h}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, cells]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            {cells.map((c, i) => (
              <td key={i}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export const Items = ({ items }: { items: Eaten[] }) =>
  !items.length ? (
    <p>No ingredients given.</p>
  ) : (
    <ul className="foodItems">
      {items.map((item, i) => (
        <li key={i}>
          <span>
            {item.name}
            {item.instead && <small>Instead of {item.instead}</small>}
          </span>
          <span>{amountText(item) || "No quantity"}</span>
        </li>
      ))}
    </ul>
  );

// What was planned next to what was eaten.
export function Compared({ planned, eaten }: { planned: Total; eaten: Total }) {
  return (
    <>
      <Figures
        name="Planned against eaten"
        heads={["Planned", "Eaten", "Change"]}
        rows={nutrients.map((n) => {
          const by = compare(eaten[n], planned[n]);
          return [
            nutrientNames[n],
            [
              <Known sum={planned[n]} text={(v) => valueText(n, v)} />,
              <Known sum={eaten[n]} text={(v) => valueText(n, v)} />,
              by === null
                ? "Unknown"
                : by === 0
                  ? "Same"
                  : (by > 0 ? "+" : "−") + valueText(n, Math.abs(by)),
            ],
          ];
        })}
      />
      <p>A change is shown only when both sides are complete.</p>
    </>
  );
}
