# Deeksha handoff - functional slice 02B Weekly planning

Third 02B follow-up complete, awaiting Codex review of 95f056c..HEAD. Hold 04. Preserve Ember, zero hosted UI allowance.

Fixed in web/week.ts, with a regression test in tests/week.ts that failed first. A copy of a block moved in from another week carries that block's whole ID. `fit` now reads the slot after the last date (`slotOf`), so copied Study and Revision follow the mode of the day they land on: 90/15 on Normal, 20/5 on Minimum, optional on Recovery. A copy of a copy starts from the full length again, and so does a swap. Lengths set by hand stay. IDs, duplicate checks and attachment checks are unchanged.

Build, standard and browser tests passed on Linux Chromium, 33 of 33. Both runs, standard and browser, passed 33 of 33 on Windows Edge.

Not tested: NAS, production PostgreSQL, Safari, real phones.

Risks: reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota. Changing a day's mode later does not refit blocks moved or copied there from another week, as before.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. After user approval start 04 (scope 5).
