# Deeksha handoff - functional slice 04A Recipes and nutrition

04 is approved (4fe4769..0649d4e). 04A is built on claude/project-thread-yvguub, awaiting Codex review of 0c4385a..HEAD. Hold 04B, 04C and later. Preserve Ember, zero hosted UI allowance.

Built in Health > Food: recipes, portions, planned meals, food logs, substitutions, drinks with electrolytes, supplements, daily targets, seven days of history. The demo meal log (web/Meals.tsx) is gone.

Paths: src/trackTypes.ts (recipe, meal, food, drink, supplement, intake), web/nutrition.ts (figures), web/Food.tsx, web/FoodForms.tsx, web/Health.tsx, scripts/sample.ts. Plans and logs copy their food, so recipe edits never reach them. Tests: tests/nutrition.ts, tests/main.ts.

Build, standard and browser tests passed on Linux Chromium. Edge on Windows passed as well, 52 of 52. NAS, production PostgreSQL, Safari and real phones untested.

Limits: nutrition is entered per ingredient for its quantity. Drinks add no calories. Recipe clips use the demonstration limits, so no photos. Weekly templates, sharing and groceries are 04B. Nonblocking 04 wording: "1 rides a week".

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. Start 04B only after user approval.
