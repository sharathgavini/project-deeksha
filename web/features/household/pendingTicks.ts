import type { Home, Shared } from "../../../src/contracts/household.ts";
import { withShared } from "./shared.ts";

// Grocery ticks show at once, before the server has them. To keep both people's
// lists the same, the last state from the server and this page's own taps stay
// apart, and the list on screen is the two put together:
// 1. A tap waiting for its answer covers the server's state for that line.
// 2. The answer gives the tick count the household reached with that tap.
// 3. A server state with that count already includes the tap, and perhaps a
//    newer one by the other person, so from then on the server's state shows.
// A later tap on a line replaces the earlier one here. The server skips an
// earlier tap that arrives after it.
type PendingTick = {
  household: number;
  tapNumber: number;
  mark: Shared<"tick">;
  // The household's tick count with this tap in it, once the server answered.
  savedAtCount?: number;
};
// By line, the latest tap on each.
export type PendingTicks = Record<string, PendingTick>;
export const withPendingTicks = (
  home: Home,
  pending: PendingTicks,
  // The count at which the ticks of a week were read.
  countOf: (week: string) => number = () => home.ticks,
): Home =>
  withShared(
    home,
    Object.values(pending)
      .filter(
        (p) =>
          p.household === home.id &&
          (p.savedAtCount === undefined ||
            p.savedAtCount > countOf(p.mark.body.week)),
      )
      .map((p) => p.mark),
  );
// Marks a tap as saved, unless a later one has replaced it.
export const confirmTick = (
  pending: PendingTicks,
  line: string,
  tapNumber: number,
  savedAtCount: number,
): PendingTicks =>
  pending[line]?.tapNumber === tapNumber
    ? { ...pending, [line]: { ...pending[line], savedAtCount } }
    : pending;
export const dropTick = (
  pending: PendingTicks,
  line: string,
  tapNumber: number,
): PendingTicks => {
  if (pending[line]?.tapNumber !== tapNumber) return pending;
  const { [line]: failed, ...rest } = pending;
  return rest;
};
