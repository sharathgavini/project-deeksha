# Meals (04D) in progress. 4e959bb runs on the synthetic NAS. Real data on hold.

**Meals.** Approved 28 December 2026, 13:15 UTC. Scope in SCOPE.md, choices in docs/DECISIONS.md. One commit per step, no push:

- DONE, with unit, server and affected browser tests: a) meals and times, b) Meals screen (`web/features/food/Meals.tsx`), c) repeats, d) vegetarian days, e) partner link, f) private food photos (`src/photos.ts`, table `photos`, no new schema version).
- g) Encrypted photo backup in `scripts/backup.sh`, restore drill passed on the PC. Install it after the 29 December run was checked and before the new image (PRIVATE_LAUNCH.md B, D5).
- Sample data: `scripts/fill.ts meals` (`scripts/sampleMeals.ts`).
- Image 4e959bb with a) to g) is on the NAS since 28 December, with sample data only.
- NOW: MEAL-13 to MEAL-15 in SCOPE.md, after the owner's iPhone test. Each dish stays a row, and the rows of one day and meal show as one meal. When to buy is one new row per household and one per person.
- DONE in MEAL-13: a) and f) one button per meal (`MealLog.tsx`, `quickSave.ts`), b) More menu. Then c) to e), MEAL-14, MEAL-15.
- NEXT: full suites, image, owner review. Not tested: HEIC, camera and share sheet on an iPhone.

Do not install a new scripts/backup.sh on the NAS before the 03:30 IST run of 29 December is checked. Never make or print a real key.

**NAS.** App 4e959bb, scripts/backup.sh still 775ce98 (OPS-01), both installed 28 December 2026. Evidence in docs/PRIVATE_LAUNCH.md and docs/AUDIT_STATUS.md. No merge or account cutover.

Next check the 03:30 IST backup of 29 December, the first scheduled run and the first full one with the new script, before any manual one. Owner must set a TrueNAS mail server and root mail address: until then warnings and failures reach nobody. Synthetic backups go at A10 step 7, not before. Then docs/PRIVATE_LAUNCH.md A6 and A8 device checks, A9 Immich import comparison, owner-approved A10. Keep the certificate gate on and preserve NAS Compose. Three synthetic accounts must be retired before real data.

Preserve Ember, NAS limits, zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch. Owner questions remain about Learn calendar, missing topics and per-platform captions.
