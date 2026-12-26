# Deeksha handoff - 04B delayed grocery response fixed, ready for review

Review 0ba4716..HEAD on claude/project-thread-yvguub. 04A and 06A approved. Preserve Ember, zero hosted UI allowance. Keep 04 wording deferred.

Fixed the delayed /tick response finding. The page now keeps the last server state and its own pending taps apart, and combines them for display. An answer gives the household's tick count with that tap in it. Once the server state has that count, it wins, so a newer change by the partner shows without another tap or reload. A newer pending tap on a line stays on top. Server ordering is unchanged. The rules are documented in web/household.ts (withPendingTicks) and used in web/main.tsx.

The regression holds the response after the server saved and failed first (tests/main.ts). Rules covered in tests/household.ts. Standard 64/64 and Chromium passed on Linux. Windows build, standard and Edge passed as well, 64 of 64. NAS, production PostgreSQL, Safari and phones untested.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: Codex review of the grocery fix. Hold engineering work, deferred items and 04C.
