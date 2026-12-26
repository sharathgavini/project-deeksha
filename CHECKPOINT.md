# Deeksha handoff - functional slice 04A Recipes and nutrition

The remaining 04A finding (5281b5d) is fixed on claude/project-thread-yvguub, awaiting Codex review of 5281b5d..HEAD. Hold 04B. Preserve Ember, zero hosted UI allowance.

- Every saved meal and food log now has origin: recipe, plan or typed (src/trackTypes.ts), next to the portioned mark on each item. It stays when all original ingredients are gone.
- web/nutrition.ts: originOf decides if Portions shows. followsPortions trusts a record with an origin or a mark. The name and unit match serves only records with neither. A log saved without them follows its plan's marks if the plan has them.
- web/Food.tsx, web/FoodForms.tsx and scripts/sample.ts use it. Older records are not rewritten until the user saves them.

Tests failed first: tests/nutrition.ts, and tests/main.ts for a plan, a direct recipe log and a log of a plan with only a substitute and added food left. Build and tests passed on Linux Chromium. Edge on Windows passed as well, 53 of 53. NAS, production PostgreSQL, Safari and real phones untested. Keep 04 wording issue deferred.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. Start 04B only after user approval.
