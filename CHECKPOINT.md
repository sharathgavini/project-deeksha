# Deeksha handoff - ENG-05 done, ENG-06 next

Branch claude/project-thread-yvguub. 04A, 04B, 06A, ENG-01 and ENG-02 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

The owner approved ENG-02A to ENG-06 as one sequence on 26 December 2026. Independent reviews replace Codex stops. docs/AUDIT_STATUS.md tracks findings. The Learn interview pack (355f7e2) awaits separate review.

Done: ENG-02A (test discovery, shared schema, Progress measures). ENG-03 (web/app, web/features, web/shared, web/ui, no circular imports). ENG-04 (src/app.ts takes a database, src/server.ts only starts, src/contracts holds types and checks). ENG-05 (tests/unit, integration, e2e, fixtures, helpers; 42 independent browser scenarios; docs/TESTING.md maps the old test). Each had an independent review with all confirmed findings fixed. Evidence is in docs/DECISIONS.md. Intended server changes: malformed JSON gives 400, a missing asset 404, faults are logged without content, a dropped database connection no longer stops the app.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Browser tests run with npm run test:e2e. BROWSER_TEST is gone.

Next: ENG-06 per docs/BUILD.md, then one report and stop for the owner. No functional fixes, 04C, push or merge.
