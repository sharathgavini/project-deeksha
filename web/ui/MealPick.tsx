import type { Home } from "../../src/contracts/household.ts";
import { offeredMeals } from "../shared/meals.ts";
import { Field } from "./Controls.tsx";

// Which meal of the day. Its value is the ID of the meal.
export const MealPick = ({
  home,
  value,
}: {
  home: Home | null;
  value: string;
}) => (
  <Field label="Meal">
    <select name="meal" defaultValue={value}>
      {offeredMeals(home, value).map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  </Field>
);
