# MEAL-17, MEAL-18, LEARN-01 and the NAS script built 29 Dec 2026. Local only.

Next action: the owner installs with DEPLOY.txt from the release folder outside Git and validates. Stop until then. Codex still reviews everything after c2204fe. Synthetic NAS still runs BLOCK-01 86205b3. Nothing pushed, merged or deployed.

MEAL-17 and MEAL-18: MealDrawer, MealPick, web/shared/meals.ts, DishRows, DishForm, LogFood, household.css, mealLog.css, records.css. Tests: dishes.

LEARN-01: web/features/learn (sessions, StudyCalendar, SessionForm, PlanForm, PlanDetails), web/ui/Calendar, BlockDetails, Workspace, planner/area, src contracts, history and selections. Tests: sessions, studyPlans, history, isolation.

NAS script: scripts/nas (bundle.ts, deploy.sh, send.ps1), docs/NAS.md. Test: nasBundle. Rehearsed in local Docker from 86205b3: install, same version again, rollback, wrong checksum, no space, wrong folder, version that does not start, closed shell, database down.

Run on Windows: check, build and bundle passed. Standard tests 328 passed, 3 skipped (PG17 schema/household, Linux shutdown, backup symlink), not run separately. Edge browser 170/170.

Risks: the pasted line never ran in zsh or on TrueNAS. An older app ignores study plans and refuses to change a study link that has a material. Compressed bundle limit raised to 235 KB. No real iPhone run. New screens not looked at in the light theme.

OPS-02 paused in stash.  No real-data cutover.

Meals 04D through MEAL-16 built. iPhone HEIC, camera and sharing open. NAS script 775ce98, OPS-01 7/4/2, TrueNAS mail delivery unconfirmed. Photo backup upgrade needs owner-held key and public certificate per PRIVATE_LAUNCH.md D5. No real photos. Keep certificates, Compose and NAS limits. A6, A8, A9 and owner-approved A10 open. Preserve Ember and zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch.
