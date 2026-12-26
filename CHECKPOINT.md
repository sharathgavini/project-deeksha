# Deeksha handoff - functional slice 04A Recipes and nutrition

Codex approved 04A after reviewing 5281b5d..dfc684a on claude/project-thread-yvguub. YouTube exercise requirements updated in SCOPE.md, docs/BUILD.md, docs/DESIGN.md, CHECKPOINT.md and CLAUDE.md. Documentation only. git diff --check, no app tests rerun. Preserve Ember, zero hosted UI allowance.

Verified origin and portion handling in src/trackTypes.ts, web/nutrition.ts, web/FoodForms.tsx and web/Food.tsx. Plans, direct recipe logs and logs of plans retained Portions after removing every original ingredient. Changing to two portions kept hand-added toast at 50 g and 135 kcal.

Windows build passed. Standard and Edge browser tests passed 53/53 each, including tests/main.ts and tests/nutrition.ts. Repeated all three scenarios separately in Edge on port 3015 with simulated writes. No demo data changed. Checked legacy matching and read-only behavior locally.

Origin identifies the source type. Direct logs have no recipe ID. Older unmarked direct logs can look like typed food and lack Portions. NAS, production PostgreSQL, Safari and real phones untested. Keep 04 wording issue deferred.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: 04B Weekly household meals (scope 5) approved to start on user direction. No implementation started.
