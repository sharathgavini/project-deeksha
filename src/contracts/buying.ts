// When to buy an ingredient, by its name in small letters. One without an entry
// goes by what its name tells.
import { oneOf, orNull, plain, upTo, whole, type Check } from "./checks.ts";

export const whens = ["none", "day", "sunday", "pantry"] as const;
// "day" is the morning it is cooked, "sunday" the one before that week,
// "pantry" is kept at home so it never triggers a reminder.
export type When = (typeof whens)[number];
export type Whens = Record<string, When>;
// What was bought for the meals of only one person, by week and line.
export type Got = Record<string, { quantity: number | null; unknown: number }>;
export const buyingId = "buying";

const mapOf =
  (most: number, value: Check): Check =>
  (v) =>
    plain(v) &&
    Object.keys(v).length <= most &&
    Object.entries(v).every(
      ([key, x]) => !!key.trim() && key.length <= 300 && value(x),
    );
export const whenMap = mapOf(2000, oneOf(whens));
export const gotMap = mapOf(
  2000,
  (v) =>
    plain(v) &&
    Object.keys(v).length === 2 &&
    orNull(upTo(1e9))(v.quantity) &&
    whole(0, 1000)(v.unknown),
);
