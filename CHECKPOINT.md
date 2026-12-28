# Meals (04D) in progress. FIX-05 runs on the synthetic NAS. Real data on hold.

**Meals.** Approved 28 December 2026, 13:15 UTC. Scope in SCOPE.md, choices in docs/DECISIONS.md. One commit per step, no push:

- DONE, with unit, server and affected browser tests: a) meals and times, b) Meals screen (`web/features/food/Meals.tsx`), c) repeats (`web/shared/repeats.ts`), d) vegetarian days (`web/shared/vegDays.ts`), e) partner link (`web/shared/joinLink.ts`), f) private food photos (`src/photos.ts`, table `photos`, no new schema version).
- g) Encrypted photo backup in `scripts/backup.sh`, restore drill passed on the PC. Install it after the 29 December run was checked and before the new image (PRIVATE_LAUNCH.md B, D5).
- Sample data: `scripts/fill.ts meals` (`scripts/sampleMeals.ts`), tests passed.
- 28 December: unit and integration 307 passed, 3 skipped. PostgreSQL 112 passed, 2 skipped. Browser suites 151 passed. Review done.
- Image 3921d0b built. Update from 91574f2, rollback and backup rehearsed on the PC.
- NEXT: owner review, then deploy on their word. Not tested: a real iPhone (HEIC, camera, share sheet) and the NAS.

Do not install a new scripts/backup.sh on the NAS before the 03:30 IST run of 29 December is checked. Never make or print a real key.

**NAS.** FIX-05 91574f2 and scripts/backup.sh 775ce98 (OPS-01) installed 28 December 2026. Old script kept as backup.old.sh. Evidence in docs/PRIVATE_LAUNCH.md and docs/AUDIT_STATUS.md. No merge or account cutover.

Next check the 03:30 IST backup of 29 December, the first scheduled run and the first full one with the new script, before any manual one. Owner must set a TrueNAS mail server and root mail address: until then warnings and failures reach nobody. Synthetic backups go at A10 step 7, not before. Then docs/PRIVATE_LAUNCH.md A6 and A8 device checks, A9 Immich import comparison, owner-approved A10. Keep the certificate gate on and preserve NAS Compose. Three synthetic accounts must be retired before real data. Immich import is untested.

Preserve Ember, NAS limits, zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch. Owner questions remain about Learn calendar, missing topics and per-platform captions.
