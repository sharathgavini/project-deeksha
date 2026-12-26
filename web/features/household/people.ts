import type { Dish, Home } from "../../../src/contracts/household.ts";
import { portionOf } from "./meals.ts";

export const nameOf = (home: Home, id: number) =>
  id === home.me ? "You" : (home.members.find((m) => m.id === id)?.name ?? "");
export const whoText = (dish: Dish, home: Home) =>
  home.members
    .map((m) => {
      const n = portionOf(dish, m.id);
      return `${nameOf(home, m.id)} ${n || "not eating"}`;
    })
    .join(" · ");
