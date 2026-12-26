# Deeksha handoff - functional slice 04A Recipes and nutrition

Codex approved 04A after reviewing 5281b5d..dfc684a on claude/project-thread-yvguub. Review changed CHECKPOINT.md and CLAUDE.md only. Preserve Ember, zero hosted UI allowance.

Verified origin and portion handling in src/trackTypes.ts, web/nutrition.ts, web/FoodForms.tsx and web/Food.tsx. Plans, direct recipe logs and logs of plans retained Portions after removing every original ingredient. Changing to two portions kept hand-added toast at 50 g and 135 kcal.

Windows build passed. Standard and Edge browser tests passed 53/53 each, including tests/main.ts and tests/nutrition.ts. Repeated all three scenarios separately in Edge on port 3015 with simulated writes. No demo data changed. Checked legacy matching and read-only behavior locally.

Origin identifies the source type. Direct logs have no recipe ID. Older unmarked direct logs can look like typed food and lack Portions. NAS, production PostgreSQL, Safari and real phones untested. Keep 04 wording issue deferred.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: 04B Weekly household meals (scope 5) approved to start on user direction. No implementation started.
