# MEAL-17, MEAL-18 and LEARN-01 built 29 Dec 2026. Local only.

Next action: finish the NAS bundle script, a commit on claude/peaceful-ride-mzj0vh. Then the owner validates. Codex still reviews everything after c2204fe. Synthetic NAS still runs BLOCK-01 86205b3 (rollback image deeksha:before-86205b3). Nothing pushed, merged or deployed.

MEAL-17 and MEAL-18: MealDrawer, MealPick, web/shared/meals.ts, DishRows, DishForm, LogFood, household.css, mealLog.css, records.css. Tests: tests/e2e/dishes.test.ts.

LEARN-01: web/features/learn (sessions, StudyCalendar, SessionForm, PlanForm, PlanDetails), web/ui/Calendar, BlockDetails, Workspace, planner/area, src contracts, history and selections. Tests: sessions, studyPlans, history, isolation.

Workouts are set up in + New entry, Edit block and block details, for Gym or Rehab, without a routine. Decisions in SCOPE.md (last section) and docs/DECISIONS.md. Changes: src/contracts (exercises, records, routines), web/features/agenda (workout.ts, WorkoutFields, WorkoutForm, BlockEditor, TargetFields, Attach, BlockDetails), health/SetFields, planner/EntryEditor, week/draft, web/app, scripts/bundle.ts.

Run on Windows: check, build and bundle passed. Standard tests 322 passed, 3 skipped (PG17 schema/household, Linux shutdown, backup symlink), not run separately. Edge browser 164/164.

Risks: the app from before refuses to save the new plan shapes. Compressed bundle limit raised 223 to 227 KB. First load is 38 bytes under its limit. Week copy takes an attached routine, not its one-day changes. No real iPhone or real PostgreSQL run.

OPS-02 paused in stash.  No real-data cutover.

Meals 04D through MEAL-16 built. iPhone HEIC, camera and sharing open. NAS script 775ce98, OPS-01 7/4/2, TrueNAS mail delivery unconfirmed. Photo backup upgrade needs owner-held key and public certificate per PRIVATE_LAUNCH.md D5. No real photos. Keep certificates, Compose and NAS limits. A6, A8, A9 and owner-approved A10 open. Preserve Ember and zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch.
