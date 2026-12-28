import type { Rec } from "../../../src/contracts/records.ts";

// What was eaten instead of something planned.
export const eatenText = (body: Rec<"food">["body"]) =>
  body.items
    .filter((i) => i.instead)
    .map((i) => `${i.name} instead of ${i.instead}`)
    .join(", ");
