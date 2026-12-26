# Deeksha handoff - functional slice 04A Recipes and nutrition

All three 04A Codex findings (bd37f48) are fixed on claude/project-thread-yvguub, awaiting Codex review of bd37f48..HEAD. Hold 04B. Preserve Ember, zero hosted UI allowance.

1. Targets (web/Food.tsx, web/FoodForms.tsx): defaults, lookup and archive use the selected Food day. The form names the dated set it adds, changes or replaces.
2. Portions picked on a recipe carry into Plan this and Log this, and survive Cancel. Unpicked, one portion.
3. Items from a recipe or plan are saved with portioned: true (src/trackTypes.ts) and alone follow the portions. Added food and substitutes stay as entered, also when logging a plan. Logs made straight from a recipe keep Portions on reopening. Records without the mark match their source by name and unit (followsPortions in web/nutrition.ts).

Tests failed first in tests/main.ts and tests/nutrition.ts. Build and tests passed on Linux Chromium. Edge on Windows passed as well, 53 of 53. NAS, production PostgreSQL, Safari and real phones untested. Keep 04 wording issue deferred.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. Start 04B only after user approval.
