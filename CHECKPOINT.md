# Deeksha handoff - private daily use readiness, waiting for Codex

Branch claude/peaceful-ride-mzj0vh. Codex verified b3b4e81 on Windows. Review b3b4e81..HEAD. ENG-07 and FIX-02 are built and reviewed twice. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

Fixed since: records saved twice after a lost answer, forms closed by a late answer, exports in Indian scripts, races between two people in a household, a clean stop, a wrong ORIGIN. Findings and R1 to R14 for later approval: docs/AUDIT_STATUS.md. Reasons: docs/DECISIONS.md. Runbook: docs/PRIVATE_LAUNCH.md.

Changed: src (household, export, rows, exerciseHistory, config, server), web/app, web/ui forms, web/shared/newId.ts, tests, docs. No change to the schema, compose.yaml or bundle limits.

Checked on Linux with Node 24: check, build, bundle limits, 232 unit and integration tests, 90 browser tests. Integration tests on PostgreSQL 17: 93 pass, 1 skipped with a reason. Final image: upgrade, restart, rollback, backup, restore.

Watch in review: 111 compressed bytes are left for the first load. Races show only with TEST_DATABASE_URL.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Not tested: this version on Windows, NAS, HTTPS proxy, Edge, Safari, real phones.

Next: Codex reviews and runs npm run verify. Then the NAS rehearsal with made-up records, after approval. No merge or deployment before that. Hold F10, 04C, 05 and R1 to R14.
