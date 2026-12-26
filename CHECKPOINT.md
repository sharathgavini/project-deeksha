# Deeksha handoff - functional slice 04 Training and rehab

02B is approved by Codex (95f056c..a11d680). 04 is built, awaiting Codex review of 872c857..HEAD. Hold 04A, 04B, 04C and later. Preserve Ember, zero hosted UI allowance.

Built: rides, targets, FTP, goals, sleep, symptoms, sets with load and discomfort, last-time comparison, routine run from Today, Health tabs, weekly copy of targets, sample history.

Paths: src/trackTypes.ts and src/track.ts (record kinds, one active target per block), web/training.ts (logic), web/TrainingForms.tsx, web/BlockDetails.tsx (Run, Ride), web/Health.tsx, web/Meals.tsx (demo only), scripts/sample.ts. Tests: tests/training.ts, tests/main.ts.

Build, standard and browser tests passed on Linux Chromium. Edge on Windows passed as well, 42 of 42.

Not tested: NAS, production PostgreSQL, Safari, real phones.

Risks: the rest timer is silent and stops when the block closes. No import from bike computers or watches. A run saves each step, so stopping halfway keeps finished steps.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. Start 04A only after user approval.
