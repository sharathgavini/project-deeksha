# Deeksha handoff - functional slice 02A Agenda details

Slices 01, 02, 03 and UI-01 to UI-04 complete and reviewed. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

02A review requires fixes. Added a requirement in SCOPE.md and docs/BUILD.md for Claude to implement in 02A. A compact looping exercise icon goes immediately after the Seated row step title only. Keep the drawer layout and text, respect reduced motion. Broader exercise media remains in 04. Updated CHECKPOINT.md and CLAUDE.md. Documentation only, ran npm run checkpoint and git diff --check. No app tests rerun.

Reviewed 2d6a099..4af5998. Only CHECKPOINT.md and CLAUDE.md changed for review. npm run checkpoint, build, npm test, BROWSER_TEST=1 npm test (Windows Edge, 12/12 both), git diff --check passed. Inspected Edge screenshots and read port 3010 sample via API. No NAS, production PostgreSQL or calendar import verification.

Next: hold 02B. Write regression tests and fix 02A before review.

1. web/track.ts appointments suppresses every linked round. In memory, linking Dec 26 Northstar to Dec 25 study reduced scheduled rows from one to zero. Keep the interview at its own IST time across moves and reschedules. Revise tests/agenda.ts:208. In web/BlockDetails.tsx show cancelled/archived status and hide Join for inactive rounds.
2. web/Routines.tsx drops item IDs, matches by active title. Archive a referenced item, edit only the objective, then attach again. The step gets a blank replacement or a namesake. Preserve IDs unless explicitly changed.
3. web/main.tsx passes no due recalls to NextAction. Avoid Day complete or No entries when recalls remain.
4. Legacy New York 2027-03-14 02:30 causes Invalid time value in web/Career.tsx. Allow correction without crashing or exporting.

Keep block completion explicit. Conflicts still lose drafts on reload. Protect drafts before large weekly edits. Update both handoffs after each iteration.
