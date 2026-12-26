# Deeksha handoff - ENG-02 ready for review

ENG-02 is done on claude/project-thread-yvguub. Review d3e6215..HEAD. 04A, 04B, 06A and ENG-01 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

Progress.tsx, progressMetrics.ts and progress.css moved to web/features/progress/. Only import paths changed, there and in web/main.tsx and tests/progress.ts. The production build is byte-identical before and after. All four views, both themes, 1320 and 375 px and the weekly export matched in Chromium. Test names unchanged. Standard 64/64 and Chromium passed on Linux. Windows build, standard and Edge passed as well, 64 of 64. NAS, production PostgreSQL in the browser, Safari and phones untested.

Two independent audits, documentation only: 34 functional findings in docs/FUNCTIONAL_AUDIT.md and 28 technical ones in docs/ARCHITECTURE.md. Standards added to docs/ENGINEERING.md. docs/BUILD.md has a proposed backlog. No finding is fixed or approved yet. Main risks: F1 and F6 change or hide recorded training, F7 Planner lists all history, AQ-01 loading outgrows NAS memory after years of heavy use.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: Codex review of ENG-02. The owner then decides on the backlog order and the open questions in the functional audit. Hold ENG-03, 04C, deferred items and all findings.
