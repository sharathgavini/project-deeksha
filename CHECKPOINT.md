# Deeksha handoff - FIX-01 approved locally

Branch claude/project-thread-yvguub. 04A, 04B, 06A, ENG-01 and ENG-02 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

ENG-02A through ENG-06 approved. Learn pack separate review pending.

FIX-01 reviewed be1984f..be4a0bb. F1 preserves existing dates and defaults first logs to block day capped at today. Cannot recover previously overwritten dates. F6 restores replaced-plan history.

Codex approved 52ce62a..17a1502. Windows npm run verify passed 126 standard and 46 Edge tests, none skipped. Synthetic 50/60/65 kg replay gave two sessions and 50 kg previous in form and Health. Review changed CHECKPOINT.md and CLAUDE.md only. Exercise history groups by block and log date. Goals and rehab can count a multi-day block once. The form follows exercise identity across category changes while Health separates categories. Keep both distinctions visible for policy review.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Browser tests run with npm run test:e2e. BROWSER_TEST is gone.

Run npm ci once, since oxlint is new. Not tested: NAS, Docker, PostgreSQL 17, Safari, real phones.

Next: await owner decision on ENG-07 before real history import. Hold F10, 04C and other findings.
