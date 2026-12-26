# Deeksha handoff - functional slice 04A Recipes and nutrition

Codex reviewed 0c4385a..18e9f00 on claude/project-thread-yvguub. Hold 04B. Preserve Ember, zero hosted UI allowance. Review changed CHECKPOINT.md and CLAUDE.md only.

1. web/Food.tsx and web/FoodForms.tsx: Dec 16 shows 2100 kcal. Change targets opens today's 2200 and Archive removes today's target. Use the selected Food day for defaults, lookup and archive. Show which dated record will change.
2. RecipeView to MealForm: select two portions of Overnight oats (936 kcal). Plan this and Log this reset to one (468). Carry explicit selection through both actions. tests/main.ts currently retypes 2.
3. MealForm: log Lentil soup with + Add food, Toast 50 g 135 kcal. Two portions keep toast fixed. Save one portion, reopen and change to two. Toast now doubles to 100 g 270 kcal. Preserve manually entered amounts across edits.

Windows build passed. Standard and Edge tests passed 52/52 each. Edge demo 3015 reviewed at 375 and 1320 px in both themes. Simulated writes in browser for 1 and 3. No demo data changed. NAS, production PostgreSQL, Safari and real phones untested. Keep 04 wording issue deferred.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: add failing regression tests, fix all three, rerun build and both suites. Stop for Codex review before 04B.
