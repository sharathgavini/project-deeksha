import type { Home } from "../../../src/contracts/household.ts";
import { offeredMeals } from "../../shared/meals.ts";
import { Field } from "../../ui/Controls.tsx";

// Which meal of the day. Its value is the ID of the meal.
export const MealPick = ({
  home,
  value,
  name = "meal",
}: {
  home: Home | null;
  value: string;
  name?: string;
}) => (
  <Field label="Meal">
    <select name={name} defaultValue={value}>
      {offeredMeals(home, value).map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  </Field>
);
