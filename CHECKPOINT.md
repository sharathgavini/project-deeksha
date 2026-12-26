# Deeksha handoff - functional slice 02B Weekly planning

02B needs follow-up. Reviewed 5bb0ce7..216c090. Only CHECKPOINT.md and CLAUDE.md changed. Preserve Ember, no hosted UI allowance.

Ran npm run checkpoint, git diff --check, npm run build, npm test and BROWSER_TEST=1 npm test (Windows Edge, 26/26 each). Inspected 375px and 1320px captures. In isolated synthetic demo on 3020 verified copy, repeat, Minimum day, interview conflict, template, swap and discard. No Linux, Safari, NAS or production PostgreSQL checks this pass.

Next: add regression tests and address these 02B findings before review. Hold 04.

1. Live repro in web/WeekPlan.tsx and web/main.tsx. Copy Dec 28–Jan 3, navigate to empty Jan 4–10, Confirm week. It saves 45 blocks and four links to the hidden week. Scope confirm and discard to the visible week or guard navigation.
2. Local web/week.ts probes. Swap Cycling with Gym. If another device completes Gym, resolve moves only Cycling. If Gym moves to another week, retry pulls it back. Detect changes to either side and require review of the pair.
3. copyWeek matches a same-title/time goal, suppresses the block and attaches its topic to the goal. Restrict matching to compatible blocks.
4. gaps misses equal starts if a durationless entry sorts first. Test both orders.

Reload still loses unsaved drafts. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.
