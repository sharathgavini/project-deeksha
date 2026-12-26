# Deeksha handoff - functional slice 04A Recipes and nutrition

Codex reviewed bd37f48..64cf5d0 on claude/project-thread-yvguub. Hold 04B. Preserve Ember, zero hosted UI allowance. Review changed CHECKPOINT.md and CLAUDE.md only.

Selected-day targets, recipe portions through Plan, Cancel and Log, ordinary direct recipe logs and the original added toast case passed.

One remaining issue on NEW records. Plan Overnight oats plus hand-added Toast (50 g, 135 kcal). Log that plan, leaving out all four recipe ingredients. Two portions still show 135 kcal. Save one portion, reopen the eaten entry and choose two. Toast becomes 100 g and 270 kcal. Direct recipe logs also lose Portions if no original rows remain.

web/nutrition.ts followsPortions mistakes zero marked rows for legacy data. web/FoodForms.tsx also infers direct recipe origin from remaining rows. Persist explicit scaling and origin information even with zero scalable foods. Keep name/unit fallback for legacy data only. Check src/trackTypes.ts and web/Food.tsx too.

Windows build passed. Standard and Edge tests passed 53/53 each. Demo 3015 Edge checks simulated writes locally. No demo data changed. NAS, production PostgreSQL, Safari and real phones untested. Keep 04 wording issue deferred.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: failing regression tests first, fix, rerun build and both suites. Stop for Codex review before 04B.
