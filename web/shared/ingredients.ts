// What the name of a food tells by itself. Only a first suggestion, which the
// person can change.
import type { When } from "../../src/contracts/buying.ts";

const meat =
  /\b(chicken|mutton|lamb|goat|beef|pork|bacon|ham|sausages?|keema|turkey|duck|fish|prawns?|shrimps?|crabs?|squid|salmon|tuna|pomfret|rohu|hilsa|mackerel|sardines?|anchov(y|ies))\b/i;
const eggs = /\b(eggs?|omelett?es?)\b/i;
// These name the animal and hold none, or keep for long.
const plain = /\b(egg ?less|egg-?free|vegan|vegetarian|mock|soya?)\b/i;
const keeps =
  /\b(stock|broth|sauce|powder|masala|spices?|cubes?|canned|tinned|dried|frozen|pickle|noodles)\b/i;

export const looksMeaty = (name: string) =>
  !plain.test(name) && (meat.test(name) || eggs.test(name));
export const usualWhen = (name: string): When =>
  plain.test(name) || keeps.test(name)
    ? "none"
    : meat.test(name)
      ? "day"
      : eggs.test(name)
        ? "sunday"
        : "none";
export const nameKey = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();
