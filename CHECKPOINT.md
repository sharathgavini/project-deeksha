# Deeksha handoff - ENG-07 and FIX-02 waiting for Codex

Branch claude/peaceful-ride-mzj0vh, built on 41a8c9d of claude/project-thread-yvguub. Review 41a8c9d..HEAD. 04A, 04B, 06A, ENG-01 to ENG-06 and FIX-01 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

ENG-07 reviewed and corrected. FIX-02 built (F2, F3, F4, F7, F8) and reviewed independently. Findings are in docs/AUDIT_STATUS.md, reasons in docs/DECISIONS.md, measurements in docs/SYSTEM_DESIGN.md, the way to daily use in docs/PRIVATE_LAUNCH.md.

Changed: src (planner, selections, account, export, schema), web/app, web/features/{agenda,planner,week,progress,health}, tests, docs. The schema gains one nullable column, entries.removed, and one index. The version before still works on it.

Checked on Linux with Node 24: check, build, bundle limits, 216 unit and integration tests, 78 browser tests, none skipped. Real image with PostgreSQL 17: upgrade, restart, rollback, backup, restore.

Watch in review: the total bundle limits rose by 4 kB, 3.5 kB compressed. Topics all come at the start. Decide how long removed entries are kept, now for good.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Not tested: NAS, Edge on Windows, Safari, real phones.

Next: Codex reviews. No merge or deployment before that. Hold F10, 04C and other findings.
