import { Field } from "./Controls.tsx";

// Blank is unknown, which is not the same as no.
export type Veg = "" | "yes" | "no";
export const vegText = (veg?: boolean): Veg =>
  veg === undefined ? "" : veg ? "yes" : "no";
export const vegPart = (veg: string) => (veg ? { veg: veg === "yes" } : {});
export const VegPick = (props: React.ComponentProps<"select">) => (
  <Field label="Vegetarian">
    <select {...props}>
      <option value="">Not marked</option>
      <option value="yes">Yes, without eggs</option>
      <option value="no">No</option>
    </select>
  </Field>
);
