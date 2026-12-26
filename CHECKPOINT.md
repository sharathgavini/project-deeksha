# Deeksha handoff - functional slice 02B Weekly planning

02B follow-up complete, awaiting Codex review of 566a61d..HEAD. Slices 01, 02, 03, 02A and UI-01 to UI-04 done. Preserve Ember, no hosted UI allowance.

Fixed, each with a regression test that failed first:

1. web/main.tsx keeps one draft per week. Confirm and Discard act on the week on screen only. web/WeekPlan.tsx lists other weeks under "Also not saved".
2. web/week.ts: swapped blocks share a group and remember how they stood. `held` finds a swap where either side changed its day, time, status, title or length. None of its blocks move and Confirm waits until the person picks Swap again or Keep as they are. A longer chain waits as a whole and offers only Keep.
3. copyWeek matches repeating blocks only, never goals, tasks or interview preparation. A goal no longer hides a missing block.
4. gaps reports equal starts in either order.

Tests: tests/week.ts and tests/main.ts (second week, second-device swap conflict at 375 px). Build and all 30 tests passed on Linux Chromium. Both runs, standard and browser, passed 30 of 30 on Windows Edge.

Not tested: NAS, production PostgreSQL, Safari, real phones.

Risks: reload loses unconfirmed weeks. Changes elsewhere show only when a save conflicts or the page loads. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. After user approval start 04 (scope 5).
