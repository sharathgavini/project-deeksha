# Meals (04D) in progress. FIX-05 runs on the synthetic NAS. Real data on hold.

**Meals.** Approved 28 December 2026, 13:15 UTC. Scope in SCOPE.md, choices in docs/DECISIONS.md. One commit per step, no push:

- DONE: a) configurable meals and times, 2372da8. b) Meals screen under More (`web/features/food/Meals.tsx`), dishes without ingredients, last portions, Just me, Ate it, past meals locked by the server. Unit, isolation, household and affected browser tests passed.
- c) Repeats: one row each (`src/contracts/repeats.ts`, `web/shared/repeats.ts`), past days locked. Unit, server and affected browser tests passed.
- d) Vegetarian days per person, markers on recipes, dishes and repeats (`web/shared/vegDays.ts`). Same tests passed.
- e) Partner link `/#join=` with the existing one-day code (`web/shared/joinLink.ts`), browser tests passed.
- f) Food photos (`src/photos.ts`, `src/jpeg.ts`, `web/features/food/Photos.tsx`), private, table `photos` without a new schema version. Unit, server and browser tests passed.
- NEXT: g) Encrypted photo backup, `scripts/fill.ts meals`.
- Last: full unit, PostgreSQL and browser suites, one review with privacy first, NAS image, picture sheet, report.

Do not install a new scripts/backup.sh on the NAS before the 03:30 IST run of 29 December is checked. Never make or print a real key.

**NAS.** FIX-05 91574f2 and scripts/backup.sh 775ce98 (OPS-01) installed 28 December 2026. Old script kept as backup.old.sh. Evidence in docs/PRIVATE_LAUNCH.md and docs/AUDIT_STATUS.md. No merge or account cutover.

Next check the 03:30 IST backup of 29 December, the first scheduled run and the first full one with the new script, before any manual one. Owner must set a TrueNAS mail server and root mail address: until then warnings and failures reach nobody. Synthetic backups go at A10 step 7, not before. Then docs/PRIVATE_LAUNCH.md A6 and A8 device checks, A9 Immich import comparison, owner-approved A10. Keep the certificate gate on and preserve NAS Compose. Three synthetic accounts must be retired before real data. Immich import is untested.

Preserve Ember, NAS limits, zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch. Owner questions remain about Learn calendar, missing topics and per-platform captions.
