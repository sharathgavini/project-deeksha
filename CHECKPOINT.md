# Deeksha handoff - ENG-06 done, waiting for the owner

Branch claude/project-thread-yvguub. 04A, 04B, 06A, ENG-01 and ENG-02 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

Codex reviewed 4aa6c36..2e684a8. ENG-02A through ENG-06 pass local engineering review. On Windows npm run verify passed including format, lint, types, structure, build, bundle, 103 standard and 42 Edge tests. Changed only CHECKPOINT.md and CLAUDE.md. See docs/AUDIT_STATUS.md and docs/DECISIONS.md. Learn pack separate review pending.

F1 confirmed in web/features/agenda/BlockPlan.tsx and StepForm.tsx (today overwrites log date). F6 reproduced with synthetic 60 kg lift. Archive the plan and Health still reports 60 but Progress returns null. ENG-07 required before real history import. Audit reports memory exhaustion in two of three five-year runs.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Browser tests run with npm run test:e2e. BROWSER_TEST is gone.

Run npm ci once, since oxlint is new. Not tested: NAS, Docker, PostgreSQL 17, Safari, real phones.

Next: recommend FIX-01 F1 and F6 after owner approval. Hold F10 counting policy, other findings, 04C and deployment.
