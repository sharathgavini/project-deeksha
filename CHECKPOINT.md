# Deeksha handoff - FIX-01 review follow-up

Branch claude/project-thread-yvguub. 04A, 04B, 06A, ENG-01 and ENG-02 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

ENG-02A through ENG-06 approved. Learn pack separate review pending.

FIX-01 reviewed be1984f..be4a0bb. Windows npm run verify passed 119 standard and 45 Edge tests. F1 preserves existing dates and defaults first logs to block day capped at today. Cannot recover previously overwritten dates. F6 restores replaced-plan history. One reproducible comparison mismatch remains. Changed CHECKPOINT.md and CLAUDE.md only.

Synthetic probe using tests/fixtures/replaced.ts: bench 50 kg Dec 16, 60 kg Dec 23 in replaced plan, 65 kg same block and date in current plan. web/features/health/Exercises.tsx groups Dec 23 as one session and compares against 50. lastSession in web/features/health/sessions.ts excludes only current plan ID so web/features/agenda/StepForm.tsx uses 60. Align comparison and fill with previous distinct session. Test no earlier session and different block same day too.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Browser tests run with npm run test:e2e. BROWSER_TEST is gone.

Run npm ci once, since oxlint is new. Not tested: NAS, Docker, PostgreSQL 17, Safari, real phones.

Next: owner decision on FIX-01 comparison follow-up. Hold F10, ENG-07, 04C and other findings.
