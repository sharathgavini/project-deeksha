# Deeksha handoff - functional slice 04 Training and rehab

Codex reviewed 872c857..d778b78 on claude/project-thread-yvguub. Three findings before approval. Review changed only CHECKPOINT.md and CLAUDE.md. Preserve Ember, zero hosted UI allowance.

1. web/training.ts goalProgress ignores From. On Dec 26 a one-ride goal starting Jan 2 reads 3 of 1, Reached. Exclude earlier activity and prevent future goals showing reached (web/Health.tsx).
2. web/Health.tsx exercise list and history and web/TrainingForms.tsx Last time label Partial logs without sets, actual or discomfort as Done. Reproduced with Rehab. Show Partial consistently, including alongside sets.
3. web/BlockDetails.tsx StepForm uses the initial date for lastSession. Backdate today's Bench press to Nov 1 and Last time still offers Dec 25 via Fill from last time. Recalculate on date edits, including comparisons and fill availability.

Windows build, standard and Edge browser runs passed 42/42 each. Port 3014 Edge checked five Health tabs in dark and light at 375 and 1320 px. Used transient synthetic records for 1 and 2. No demo records saved. NAS, production PostgreSQL, Safari and real phones untested. Silent rest timer stops on close. Manual ride and sleep input.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: add failing tests first, fix these three, rerun build and both suites. Stop for Codex review before 04A.
