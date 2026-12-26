# Resume protocol for any model
Run npm run checkpoint. Read CHECKPOINT.md, then just the matching numbered section of SCOPE.md and the relevant files. Treat the scope as the agreement. The check-in is the unit of work. Do not send private data, credentials, notes, dumps or logs to models. No account credentials belong in Git.

1. Work on the first unfinished slice in docs/BUILD.md board order unless the user directs otherwise. Lettered slices are separate review stops. Use the scope sections listed in the row. Preserve unrelated edits. Avoid dependency churn and broad rewrites. No AI calls in tests or background jobs. Use synthetic records.
2. Write or extend the acceptance test, implement, run targeted tests, then npm run build and npm test. Browser changes also require BROWSER_TEST=1 npm test on supported Linux. A generic note field does not satisfy structured tracking.
3. After every iteration, including interruptions and model switches, update CHECKPOINT.md first, then replace the handoff line in CLAUDE.md with the slice ID, status and next action. Keep CHECKPOINT.md authoritative and under 350 words. Include changed paths, tests actually run and remaining risks there. Verify both files agree and commit them with reviewed work. Use git log for prior history. No publishing, hosting or external invitations as a side effect of tests.
4. Switch models by opening this repo and sending the one-line resume prompt in README. Stop when acceptance passes. Avoid pasting entire conversations or the whole repo. For cost control use local models for bounded edits, fixed tests before another model turn, no autonomous retry loops. Escalate only a reproducible failing case.

## Engineering
Follow docs/ENGINEERING.md for code changes. Consult docs/ARCHITECTURE.md when changing module boundaries. Record consequential decisions and regression evidence for the final design and interview guide. Review each ENG milestone separately.

## UI implementation
Use the active ID and manual allowance from CHECKPOINT.md. Read the corresponding row of docs/BUILD.md. Follow docs/DESIGN.md. Use local models and deterministic checks by default. Never invoke a hosted fallback. Count optional hosted UI requests manually and checkpoint after each pass. Two identical failed fixes trigger a handoff with a minimal reproduction. Keep edits focused and preserve accepted patterns. Record any skipped tests honestly.
