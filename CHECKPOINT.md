# Deeksha handoff - functional slice 04 Training and rehab

The three Codex findings in 4fe4769 are fixed on claude/project-thread-yvguub, awaiting Codex review of 4fe4769..HEAD. Not approved yet. Hold 04A and later. Preserve Ember, zero hosted UI allowance.

1. web/training.ts goalProgress counts from the later of Monday and From. A future goal has no progress, is never reached and shows its start date. FTP stays the level in force once the goal starts, even if tested earlier.
2. `sessionText` marks Partial as "Partly done", with or without sets, in exercise lists, history and Last time. The Overview rehab row adds the partly done count.
3. web/BlockDetails.tsx StepForm follows the date field, so Last time, the comparison, the default unit and Fill from last time update. Typed sets stay.

Regression tests failed first: tests/training.ts, tests/main.ts. tests/main.ts also lost a leftover debug hook and a race in its Career conflict step.

Build, standard and browser tests passed on Linux Chromium. Edge on Windows passed as well, 44 of 44. NAS, production PostgreSQL, Safari and real phones untested. Silent rest timer stops on close. Manual ride and sleep input.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. Start 04A only after user approval.
