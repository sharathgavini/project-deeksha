# Meals (04D) built. 9a6cf70 runs on the synthetic NAS. Real data on hold.

**NEXT, for Codex: MEAL-17 in SCOPE.md.** On 28 December the owner rejected the look of the dish suggestions and the layout of the "Log food" form. Findings, code pointers and suggested acceptance points are there.

**Meals.** Approved. The work branch is pushed, main is unchanged. Push only when asked.

- DONE: a) meals and times, b) Meals screen (`web/features/food/Meals.tsx`), c) repeats, d) vegetarian days, e) partner link, f) private food photos (`src/photos.ts`, table `photos`, no new schema version).
- g) Encrypted photo backup in `scripts/backup.sh`, restore drill passed on the PC. Install it after the 29 December run was checked (PRIVATE_LAUNCH.md D5). No real food photos before that.
- Sample data: `scripts/fill.ts meals`. `--remove` first renews it.
- After the owner's first iPhone test: MEAL-13 to MEAL-16 in SCOPE.md. Each dish stays a row, and the rows of one day and meal show as one meal. When to buy is one new row per household and one per person.
- BUILT: MEAL-13 (`DishRows.tsx`, `LogFood.tsx`, `MealLog.tsx`), MEAL-14 (`VegDot.tsx`), MEAL-15 (`buying.ts`, `ToBuy.tsx`), MEAL-16 (`web/shared/saving.ts`).
- Full suites passed. Apart from MEAL-17 the owner's iPhone check of 9a6cf70 is still open, with HEIC, camera and share sheet.

Do not install a new scripts/backup.sh on the NAS before the 03:30 IST run of 29 December is checked. Never print a real key.

**NAS.** App 9a6cf70, with the new sample meals, and scripts/backup.sh still 775ce98 (OPS-01), both installed 28 December 2026. Evidence in docs/PRIVATE_LAUNCH.md and docs/AUDIT_STATUS.md. No merge or account cutover.

OPS-01 installed. Verify 03:30 IST on 29 December before manual runs. Check 7/4/2 rotation and test 5 GB alert delivery after TrueNAS mail setup (D2). Then docs/PRIVATE_LAUNCH.md A6, A8, A9 and owner-approved A10. Keep the certificate gate on and preserve NAS Compose. Three synthetic accounts must be retired before real data.

Preserve Ember, NAS limits, zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch. Owner questions remain about Learn calendar, missing topics and per-platform captions.
