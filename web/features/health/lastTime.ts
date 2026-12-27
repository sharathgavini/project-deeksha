import type { Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import {
  ready,
  together,
  useAccountFacts,
  useHasOlder,
  useView,
  type Status,
} from "../../shared/history.ts";
import { lastOf, lastSession } from "./sessions.ts";

// The session before a log of this step on a day. The days that came with the
// account are complete, so the server is only asked when they hold none.
export function useLastTime(
  records: Rec[],
  plan: Rec<"plan">,
  step: PlanStep,
  day: string,
  wanted: boolean,
): Status & { last?: Rec<"progress"> } {
  const { from } = useAccountFacts();
  const older = useHasOlder();
  const here = wanted ? lastSession(records, plan, step, day) : undefined;
  const known = !wanted || !day || (here && here.body.day >= from) || !older;
  const own = plan.id + "-" + step.key;
  const search = { view: "exercise", item: step.item } as const;
  const first = useView(known ? null : { ...search, until: day, log: own });
  const logs = first.data?.logs ?? [];
  const found = first.data && lastOf(logs, plan, step, day);
  // A page holds whole days, so this only goes on after a very full one.
  const oldest = logs.findLast((l) => l.log.id !== own)?.log.body.day;
  const second = useView(
    first.data?.more && !found && oldest ? { ...search, before: oldest } : null,
  );
  if (known) return { ...ready, last: here };
  return {
    ...together(first, second),
    last: found ?? second.data?.logs.find((l) => l.log.id !== own)?.log,
  };
}
