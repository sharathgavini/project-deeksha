# FIX-05 deployed on synthetic NAS. Real data on hold.

OPS-01 on claude/peaceful-ride-mzj0vh, pushed at 46931ff. Owner approved, scripts/backup.sh (775ce98) installed on the NAS 28 December 2026 16:22 IST. --rotate-only deleted 6 old rollback copies. Newest 2, today's daily and the synthetic copy remain. Old script kept as backup.old.sh. FIX-05 91574f2 deployed 28 December 2026 at about 16:02 IST. Image checksum matched. Only app replaced, NAS setup preserved. Reload every tab. No merge or account cutover.

Next check the 03:30 IST backup on 29 December, the first scheduled run and the first full backup with the new script, before any manual one. Owner must set a TrueNAS mail server and root mail address: until then warnings and failures reach nobody. Synthetic backups go at A10 step 7, not before. Complete docs/PRIVATE_LAUNCH.md A6 and A8 device checks, A9 Immich import comparison, then owner-approved A10. Keep certificate gate on and preserve NAS Compose. Three synthetic accounts must be retired before real data.

Deployment evidence in docs/PRIVATE_LAUNCH.md. Independent rollback dump verified and restored. Restored counts matched. Two temporary accounts on restored copy passed isolation, session and export checks. Test database removed, original counts unchanged. Public hostname served new bundle with Windows certificate, anonymous 403. Immich healthy but import untested. No OOM or restarts.

OPS-01 changed scripts/backup.sh, tests/unit/backup.test.ts, .gitattributes, SCOPE.md, docs/PRIVATE_LAUNCH.md and handoffs. npm run check, build, bundle passed. npm test 278 passed, 3 Windows skips. Backup tests 10 of 10 in Debian, plus a real PostgreSQL 17 dump. Browser tests not run. FIX-05 results are in docs/AUDIT_STATUS.md. Create retains opened library, first compressed bundle has 95 bytes spare.

Preserve Ember, NAS limits, zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch. Owner questions remain about Learn calendar, missing topics and per-platform captions.

Meals (04D) scoped in SCOPE.md and docs/BUILD.md, APPROVED TO BUILD 28 December 2026, 13:15 UTC. Confirmed: unlimited repeats, frequencies, six starting meals with user-set times, vegetarian days without eggs, private food photos. Encrypted photo backups confirmed. Use the proposals for MEAL-A to MEAL-K and report choices. Next: step a, configurable meals. No push.
