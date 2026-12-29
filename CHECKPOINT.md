# Workout animations fixed 29 Dec 2026. Local only.

Next action: the owner installs with DEPLOY.txt from the release folder outside Git and validates animations in a Gym and a Rehab block. Stop until then. Codex still reviews everything after c2204fe.

The owner installed 9095987 on the NAS with the script on 29 Dec and validated it on their phone. One finding: adding a workout showed no animation. MEAL-17, MEAL-18, LEARN-01 and the NAS script are in that version. This session pushed and deployed nothing.

Fix (GYM-2, REHAB-1): moves.ts (exactNames), Demonstration, workout.ts, WorkoutFields, WorkoutForm, BlockEditor, BlockPlan, RoutineRun, workout.css. Plain names get their animation, variations need one tap, other names have the selector and YouTube. Workouts saved before show plain names without being rewritten. Tests: workoutDemos (unit and browser).

Run on Windows, the parts of verify side by side: check, build and bundle passed. Standard tests 333 passed, 3 skipped (PG17 schema/household, Linux shutdown, backup symlink), not run separately. Edge browser 172/172.

Risks: compressed bundle is 136 bytes under its 235 KB limit, so the next feature needs a decision. Fix not seen on a real iPhone or in the light theme. An older app ignores study plans and refuses to change a study link that has a material.

OPS-02 paused in stash.  No real-data cutover.

Meals 04D through MEAL-16 built. iPhone HEIC, camera and sharing open. NAS script 775ce98, OPS-01 7/4/2, TrueNAS mail delivery unconfirmed. Photo backup upgrade needs owner-held key and public certificate per PRIVATE_LAUNCH.md D5. No real photos. Keep certificates, Compose and NAS limits. A6, A8, A9 and owner-approved A10 open. Preserve Ember and zero hosted UI allowance. Defer collaboration, 04C, remaining 05, R4, R5, R8-R10, R13-R19, AQ-22, dated goals and template switch.
