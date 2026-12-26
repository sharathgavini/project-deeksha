# Deeksha handoff - 04B review changes requested

04B (5de0e4b..1d8c4a7) reviewed on claude/project-thread-yvguub at e7bd2b8. 04A approved, 06A Progress visual review complete. Preserve Ember, zero hosted UI allowance. Keep 04 wording deferred.

Three reproductions in disposable synthetic Edge demo. Add failing regressions first in tests/main.ts or tests/household.ts.
1. Delay Week /home refresh, open Edit on A, change A to 1.5 portions. B saves 2 for B. Release refresh then save A. B silently returns to 1. Guard draft revision and conflicts (web/main.tsx, web/SharedWeek.tsx, web/MealDrawer.tsx).
2. Delay first /tick, untick then recheck same line. Release after second saves. A stays checked while B and server show unchecked. Preserve last intent and reconcile (web/main.tsx).
3. Move logged Monday Paneer wrap to today. Today says Logged and drawer counts Monday nutrition despite no log today. Match dish and date throughout, preserve private history (web/nutrition.ts, web/TodayMeals.tsx, web/MealDrawer.tsx, web/Food.tsx).

Only CHECKPOINT.md and CLAUDE.md changed. Windows build, standard and Edge tests 63/63 passed. Two-account copy and swap preserved earlier weeks. Linux, NAS, production PostgreSQL, Safari and phones untested.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: fix 04B only, then stop for Codex review before 04C.
