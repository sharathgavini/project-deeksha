# Deeksha handoff - functional slice 04B Weekly household meals

04A is approved (dfc684a). 04B is built on claude/project-thread-yvguub, awaiting Codex review of 5de0e4b..HEAD. Hold 04C. Preserve Ember, zero hosted UI allowance.

Built: two accounts pair with a one-time code. Health > Food has Day, Week and Groceries. Shared meals carry both portions. Swap, copy last week, day and week templates. Groceries sum cooked amounts, join g/kg, ml/L and tsp/tbsp only, and both can tick. Today lists planned meals and opens what to cook. Logs copy the food and stay private, with body.dish as a pointer.

Paths: src/home.ts, src/homeTypes.ts (tables households, members, shared_records), web/household.ts, web/SharedWeek.tsx, web/MealDrawer.tsx, web/TodayMeals.tsx, web/FoodParts.tsx (moved out of Food.tsx). Plan writes are gated by households.rev. Ticks are not gated.

Tests: tests/household.ts and two signed-in browsers in tests/main.ts. Build and tests passed on Linux Chromium. Edge on Windows passed as well, 60 of 60. NAS, production PostgreSQL, Safari and real phones untested.

Limits: shared meals include their nutrition. Clips stay private. Private planned meals are not on the list. Meals planned alone give a new partner no portion until edited. Changes arrive within five seconds on Week and Groceries only. Keep 04 wording issue deferred.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: stop for Codex review. Start 04C only after user approval.
