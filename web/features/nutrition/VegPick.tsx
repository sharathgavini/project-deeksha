import { VegDot } from "./VegDot.tsx";

// Blank is unknown, which is not the same as no.
export type Veg = "" | "yes" | "no";
export const vegText = (veg?: boolean): Veg =>
  veg === undefined ? "" : veg ? "yes" : "no";
export const vegOf = (veg: string) => (veg ? veg === "yes" : undefined);
export const vegPart = (veg: string) => (veg ? { veg: veg === "yes" } : {});
export const VegPick = ({
  value,
  ...props
}: Omit<React.ComponentProps<"select">, "value"> & { value: Veg }) => (
  <label>
    Vegetarian
    <VegDot veg={vegOf(value)} quiet />
    <select value={value} {...props}>
      <option value="">Not marked</option>
      <option value="yes">Yes, without eggs</option>
      <option value="no">No</option>
    </select>
  </label>
);
