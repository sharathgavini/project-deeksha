# Deeksha handoff - functional slice 03 Learn and Career

Slices 01, 02 and UI-01 to UI-04 complete. Shared patterns stay frozen in docs/DESIGN.md. Hosted UI allowance is zero. No hosted fallback.

Slice 03 under review. src/trackTypes.ts validates postings, applications, stages, rounds, topics and logs. src/track.ts stores them in one records table with owner-scoped parents, gated by the account revision so a change set lands completely or not at all. src/server.ts adds /track and /import and returns records from /read. web/track.ts holds recall dates, time zones and calendar files. web/Career.tsx, web/Learn.tsx, web/TopicForm.tsx, web/ui/Records.tsx, web/main.tsx and web/career.css replace the Career fixtures with saved data. web/careerDemo.ts is removed. scripts/sample.ts feeds tests and npm run demo -- --sample.

Decisions: imports match by provider ID or cleaned link and never overwrite a saved job. A recall satisfies every step up to its date. A miss in either direction is due next day. Archive replaces delete. Offer totals mark unknown parts and never convert currency.

Tests: tests/track.ts and tests/main.ts cover repeat import, two applications to one posting, independent rounds, all-or-nothing writes, isolation, stale revisions, recall dates, time zones and calendar export. npm run build, npm test and BROWSER_TEST=1 on the accounts test passed on Linux Chromium, Node 22, synthetic PGlite. Build, npm test and the Edge browser run also passed on Windows, Node v24.14.0.

Not tested: live NAS, production PostgreSQL, importing the calendar file into Google or Apple Calendar.

Remaining risks: large reads now include all records, a conflict asks for a reload that loses the open draft, edits keep no field history beyond stage and study logs, Today does not show recalls or interviews until 02A. Invitation revocation and deployment hardening remain.

Review of 1ed0353 updated CHECKPOINT.md and CLAUDE.md. Windows build and both test runs passed 9/9. Synthetic probes reproduced two gaps. Distinct provider IDs at /#/jobs/1 and /#/jobs/2 collapse to one posting. New York 2027-03-14 02:30 exports as 01:30 local. Offer comparison labels same-company applications identically.

Next: add regression tests, preserve job routes, reject nonexistent interview times, distinguish offer sources and review 03 again before 02A.
