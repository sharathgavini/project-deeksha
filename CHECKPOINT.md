# Deeksha handoff - functional slice 02A Agenda details

Slices 01, 02, 03 and UI-01 to UI-04 complete and reviewed. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

02A review requires fixes. src/trackTypes.ts and src/track.ts add library items, routines, dated plans, step progress and links to topics and rounds, all in the existing records table. src/server.ts rejects links to blocks, items or records the account does not own. web/track.ts copies plans, counts progress and lists interviews in IST. New web/BlockDetails.tsx, web/Routines.tsx and web/Recall.tsx (moved out of web/Learn.tsx). Changed web/main.tsx, web/Planner.tsx, web/ui/Agenda.tsx, web/career.css, scripts/sample.ts and scripts/demo.mjs.

Reviewed 2d6a099..4af5998. Only CHECKPOINT.md and CLAUDE.md changed for review. npm run checkpoint, build, npm test, BROWSER_TEST=1 npm test (Windows Edge, 12/12 both), git diff --check passed. Inspected Edge screenshots and read port 3010 sample via API. No NAS, production PostgreSQL or calendar import verification.

Next: hold 02B. Write regression tests and fix 02A before review.

1. web/track.ts appointments suppresses every linked round. In memory, linking Dec 26 Northstar to Dec 25 study reduced scheduled rows from one to zero. Keep the interview at its own IST time across moves and reschedules. Revise tests/agenda.ts:208. In web/BlockDetails.tsx show cancelled/archived status and hide Join for inactive rounds.
2. web/Routines.tsx drops item IDs, matches by active title. Archive a referenced item, edit only the objective, then attach again. The step gets a blank replacement or a namesake. Preserve IDs unless explicitly changed.
3. web/main.tsx passes no due recalls to NextAction. Avoid Day complete or No entries when recalls remain.
4. Legacy New York 2027-03-14 02:30 causes Invalid time value in web/Career.tsx. Allow correction without crashing or exporting.

Keep block completion explicit. Conflicts still lose drafts on reload. Protect drafts before large weekly edits. Update both handoffs after each iteration.
