# Deeksha handoff - functional slice 02A Agenda details

Slices 01, 02, 03 and UI-01 to UI-04 complete and reviewed. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

Slice 02A complete, awaiting review. src/trackTypes.ts and src/track.ts add library items, routines, dated plans, step progress and links to topics and rounds, all in the existing records table. src/server.ts rejects links to blocks, items or records the account does not own. web/track.ts copies plans, counts progress and lists interviews in IST. New web/BlockDetails.tsx, web/Routines.tsx and web/Recall.tsx (moved out of web/Learn.tsx). Changed web/main.tsx, web/Planner.tsx, web/ui/Agenda.tsx, web/career.css, scripts/sample.ts and scripts/demo.mjs.

Decisions: a block has one plan in use. Attaching copies the routine and library text, so later edits never change it, and replacing keeps the earlier plan and log. Progress is separate from block status, and finishing every step does not complete the block. Rows in Today and Planner open details first, then Edit block. Scheduled interviews appear on their IST day until linked to a block. Recalls due appear in Today only.

Tests: tests/agenda.ts covers dated copies, partial progress, source edits, a moved block, replacement, cross-owner links and IST days. tests/main.ts repeats the flow in the browser, with a failed save and reloads. Build, npm test and the browser run passed on Linux Chromium, Node 22. The same run passed on Windows with Edge, Node 24.

Not tested: live NAS, production PostgreSQL, calendar file import.

Remaining risks: large reads include all records and plans copy their text, a conflict asks for a reload that loses the open draft, templates do not attach routines automatically, interviews cannot be marked done from the agenda. A round saved before e973d0e at a skipped clock time still breaks Career, though not the agenda. Older URL keys may need migration before deployment.

After every iteration update this file first, then the CLAUDE.md handoff line.

Next: stop for review of 02A. After user approval start 02B Weekly planning (scope 2, 2A, 2B).
