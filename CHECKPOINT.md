# Deeksha handoff - functional slice 02B Weekly planning

02B approved by Codex after reviewing 95f056c..a11d680. No blocking regressions. Preserve Ember, zero hosted UI allowance. Review changed only CHECKPOINT.md and CLAUDE.md.

web/week.ts resolves nested slot IDs for moved-in Study and Revision. tests/week.ts covers destination modes, later copies, swaps, manual lengths and duplicates.

Windows review passed npm run build, npm test and Edge BROWSER_TEST=1 npm test (33/33 each). Independent local checks verified timing, optional flags and duplicate prevention across 27 three-mode sequences, plus attachment protections after conflicts. Edge on port 3013 previewed 45 synthetic blocks and four links at 375 and 1320 px. Discarded without confirming.

Known limitation reproduced: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota. NAS, production PostgreSQL, Safari and real phones untested.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: await user direction to start 04 (scope 5).
