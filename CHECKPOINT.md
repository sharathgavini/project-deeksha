# Deeksha handoff - functional slice 03 Learn and Career

Slices 01, 02 and UI-01 to UI-04 complete. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

Slice 03 under review. src/trackTypes.ts validates postings, applications, stages, rounds, topics and logs. src/track.ts stores them in one records table with owner-scoped parents, gated by the account revision so a change set lands completely or not at all. src/server.ts adds /track and /import and returns records from /read. web/track.ts holds recall dates, time zones and calendar files. web/Career.tsx, web/Learn.tsx, web/TopicForm.tsx, web/ui/Records.tsx, web/main.tsx and web/career.css replace the Career fixtures with saved data. scripts/sample.ts feeds tests and npm run demo -- --sample.

Decisions: imports match by provider ID or cleaned link and never overwrite a saved job. A recall satisfies every step up to its date. A miss in either direction is due next day. Archive replaces delete. Offer totals mark unknown parts and never convert currency.

Tests: tests/track.ts and tests/main.ts cover repeat import, two applications to one posting, independent rounds, all-or-nothing writes, isolation, stale revisions, recall dates, time zones and calendar export. Everything passed on Linux Chromium, Node 22. Build, npm test and the Edge browser run also passed on Windows, Node v24.14.0.

Not tested: live NAS, production PostgreSQL, importing the calendar file into Google or Apple Calendar.

Remaining risks: large reads now include all records, a conflict asks for a reload that loses the open draft, edits keep no field history beyond stage and study logs, Today does not show recalls or interviews until 02A. Invitation revocation and hardening remain.

Codex review of 1ed0353 found three gaps, fixed with tests that fail on that commit. #/ job routes stay separate. Skipped interview times are rejected, and repeated ones need First or Second, stored as fold and used in the calendar file. Offers show role, job ID, application number, channel, start date and CV. Build, npm test and the browser run passed on Linux Chromium. On Windows Edge, all 9 tests passed.

Next: stop for Codex review of these fixes. Hold 02A Agenda details (scope 1, 2, 2A) for approval, then 02B Week.
