# Deeksha handoff - functional slice 03 Learn and Career

Slices 01, 02 and UI-01 to UI-04 complete. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

Slice 03 reviewed. src/trackTypes.ts validates postings, applications, stages, rounds, topics and logs. src/track.ts stores them in one records table with owner-scoped parents, gated by the account revision so a change set lands completely or not at all. src/server.ts adds /track and /import and returns records from /read. web/track.ts holds recall dates, time zones and calendar files. web/Career.tsx, web/Learn.tsx, web/TopicForm.tsx, web/ui/Records.tsx, web/main.tsx and web/career.css replace the Career fixtures with saved data. scripts/sample.ts feeds tests and npm run demo -- --sample.

Decisions: imports match by provider ID or cleaned link and never overwrite a saved job. A recall satisfies every step up to its date. A miss in either direction is due next day. Archive replaces delete. Offer totals mark unknown parts and never convert currency.

Tests: tests/track.ts and tests/main.ts cover repeat import, two applications to one posting, independent rounds, all-or-nothing writes, isolation, stale revisions, recall dates, time zones and calendar export. Everything passed on Linux Chromium, Node 22. Build, npm test and the Edge browser run also passed on Windows, Node v24.14.0.

Not tested: live NAS, production PostgreSQL, importing the calendar file into Google or Apple Calendar.

Remaining risks: large reads now include all records, a conflict asks for a reload that loses the open draft, edits keep no field history beyond stage and study logs, Today does not show recalls or interviews until 02A. Invitation revocation and hardening remain.

Codex verified e973d0e, dd02447 and cd26551. Hash routes stay distinct, skipped times rejected, repeated times require a choice and offers identify applications. Windows build and standard and Edge tests passed 9/9. Reviewed 375px and 1320px screenshots and signed-in demo on port 3010. Checked recall, interview timeline, stage history and offers without changing records. Older stored URL keys may need migration before deployment. Updated CHECKPOINT.md and CLAUDE.md.

Next: after user approval start 02A Agenda details (scope 1, 2, 2A). Test partial progress across Today and Planner. Stop before 02B.
