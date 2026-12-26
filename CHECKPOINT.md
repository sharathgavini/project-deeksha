# Deeksha handoff - 04B review fixes ready for review

All three 04B findings from b551f74 are fixed on claude/project-thread-yvguub. Review b551f74..HEAD. 04A and 06A approved. Preserve Ember, zero hosted UI allowance. Keep 04 wording deferred.

1. Meal edits compare with the meal as it was when the form opened. A change elsewhere shows in the form and Save reports a conflict. Saving again replaces it (web/MealDrawer.tsx, web/main.tsx, web/household.ts).
2. Each tap carries a page ID and number. The server drops one arriving after a later tap from that page on that line (tick_order table, kept about a day). Unconfirmed taps stay on top of refreshes (src/home.ts, src/homeTypes.ts, web/main.tsx, scripts/demo.mjs).
3. Shared meals count only logs dated on their current day. Logs are unchanged. Private meals behave as before (web/nutrition.ts, web/TodayMeals.tsx, web/Food.tsx).

Regressions failed first, using held requests with two accounts (tests/main.ts, tests/household.ts). Standard 63/63 and Chromium passed on Linux. Windows build, standard and Edge passed as well, 63 of 63. NAS, production PostgreSQL, Safari and phones untested. Pages open during an update must reload before ticking.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: Codex review of the 04B fixes. Stop before 04C.
