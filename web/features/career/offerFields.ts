import type { Offer } from "../../../src/contracts/career.ts";

export const money = (offer: Offer, value: number | null) =>
  value === null
    ? "Not given"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: offer.currency,
        maximumFractionDigits: 0,
      }).format(value);

export const offerFields = [
  ["base", "Base per year"],
  ["bonus", "Bonus per year"],
  ["equity", "Equity per year"],
  ["joining", "Joining bonus"],
] as const;
