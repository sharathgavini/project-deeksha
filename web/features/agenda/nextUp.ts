import type { Item } from "../../../src/contracts/plan.ts";
import { indiaIso } from "../../shared/dates.ts";

export const timeNow = () => indiaIso(Date.now()).slice(11, 16);

// A routine block that was moved or edited is a custom one.
export const isBlock = (i: Item) =>
  i.kind === "routine" || i.kind === "custom" || i.kind === "block";

export const minute = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
// An interview is over at its end. A block can be done late, so it stays for an
// hour. A task is to do until it is done.
function over(i: Item, today: string, now: string) {
  const round = i.id.startsWith("round-");
  return (
    i.date === today &&
    !!i.time &&
    (round || isBlock(i)) &&
    minute(i.time) + (i.timing?.minutes ?? 60) + (round ? 0 : 60) <= minute(now)
  );
}
// Due recalls come after the day's blocks, before optional ones.
export function nextUp(
  items: Item[],
  due: Item | undefined,
  today: string,
  now: string,
) {
  const left = items.filter(
    (i) => i.status === "Pending" && !over(i, today, now),
  );
  return left.find((i) => !i.timing?.optional) ?? due ?? left[0];
}
