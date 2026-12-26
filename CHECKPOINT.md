# Deeksha handoff - ENG-02A done, ENG-03 next

Branch claude/project-thread-yvguub. 04A, 04B, 06A, ENG-01 and ENG-02 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

The owner approved ENG-02A to ENG-06 as one sequence on 26 December 2026. Independent reviews replace Codex stops. docs/AUDIT_STATUS.md tracks findings. The Learn interview pack (355f7e2) awaits separate review.

ENG-02A: nested discovery, proven with a failing test. src/schema.ts shared by server and tests. Tests for all 11 Progress measures, tests/progress/browser.test.ts, tests/demo.test.ts, three compiler flags. No earlier test lost. App behavior unchanged. Linux and Windows: build, 86 standard and browser tests passed. Review found missing protein, comparison, rehab and strength cases, all added.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: ENG-03 per docs/BUILD.md. No functional fixes, 04C, push or merge.
