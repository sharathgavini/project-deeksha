# Learn audit fixes · F17 and F31 built locally

Branch claude/peaceful-ride-mzj0vh. Latest pushed build 53a0d26. Owner requested 16 audit findings in five groups (SCOPE.md). Learn is the first review stop under AGENTS.md. Next after owner review: Planner F23, F30, F34, F32, then Search and Progress F22/F21/F19, Health and sharing F33/F25/F16, accounts and security F29/AQ-15/AQ-21/AQ-22.

web/features/learn/{schedule.ts,TopicDetails.tsx} continue reviews 30 days after a successful recall on or after day 30. Misses retry tomorrow. Older topics may return as overdue. Topic History edits saved attempts and recalls in place. Correct the learning anchor separately in Edit topic. See docs/SYSTEM_DESIGN.md and docs/AUDIT_STATUS.md.

Two scheduling tests failed before the change. Seven targeted unit checks and a synthetic database correction and reload passed. Updated tests/unit/{sessions,recordRules,historyFigures}, tests/integration/{records,isolation} and tests/e2e/learn. Full run caught the new maintenance count and a previously uncovered OAuth return path. Added a public shell isolation assertion. Final npm run check, build, bundle and npm test passed (365 passed, 3 skipped, SHELL=/bin/sh). Browser use prohibited by owner, so the new UI scenario awaits validation. No hosted UI calls.

Previous work includes built-in MCP OAuth, mobile Access, shared activities, Ember loading states and six Recovery metrics. Keep code review c2204fe..53a0d26, repo restructure planning and deployment separate. Open: Garmin scheduling and historical readiness, two-account shared activity testing, encrypted photo restore and deferred audit findings. NAS email and Google Calendar parked.
