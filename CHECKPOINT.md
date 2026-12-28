# FIX-05 deployed on synthetic NAS. Real data on hold.

OPS-01 backup rotation built on local branch claude/project-thread-khpach, on top of claude/peaceful-ride-mzj0vh. Not pushed, not installed on the NAS. FIX-05 91574f2 deployed 28 December 2026 at about 16:02 IST. Image checksum and identity matched. Only app replaced. Existing Compose, tunnel, certificates, host bind and PostgreSQL preserved. Reload every tab. No merge or account cutover.

Next check first scheduled 03:30 IST backup on 29 December before manual backup. Only then install scripts/backup.sh per D1, dry run first. Synthetic backups go at A10 step 7, not before. Complete docs/PRIVATE_LAUNCH.md A6 and A8 device checks, A9 Immich import comparison, then owner-approved A10. Keep certificate gate on and preserve NAS Compose. Three synthetic accounts must be retired before real data.

Deployment evidence in docs/PRIVATE_LAUNCH.md. Independent rollback dump verified and restored. Restore matched 3 accounts, 104 entries, 95 records. Two temporary accounts on restored copy passed Create isolation, changed-session rejection and JSON export. Test database removed, original counts unchanged. Public hostname served new bundle with Windows certificate, anonymous 403. Immich healthy but import untested. No OOM or restarts observed.

OPS-01 changed scripts/backup.sh, tests/unit/backup.test.ts, .gitattributes, SCOPE.md, docs/PRIVATE_LAUNCH.md and handoffs. npm run check, build, bundle passed. npm test 278 passed, 3 Windows skips. Backup tests 10 of 10 in Debian, plus a real PostgreSQL 17 dump. Browser tests not run, no UI change. Risks: untested on TrueNAS, mail delivery unverified. Prior FIX-05 npm run verify passed 269 standard, 140 Edge. PostgreSQL 17 integration 102 passed and Linux shutdown passed. See docs/AUDIT_STATUS.md. Create retains opened library, first compressed bundle has 95 bytes spare.

Preserve Ember, NAS limits, zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch. Owner questions remain about Learn calendar, missing topics and per-platform captions. Update both handoffs every iteration.
