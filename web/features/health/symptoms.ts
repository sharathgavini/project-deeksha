import type { Bodies } from "../../../src/contracts/records.ts";

export const symptomText = (b: Bodies["symptom"]) =>
  [
    b.area,
    b.type,
    b.severity === null ? "not rated" : `${b.severity} of 10`,
    b.when,
  ]
    .filter(Boolean)
    .join(" · ");
