# Deeksha handoff - UI-02 Career

Active UI-02. User approved the Ember Career mock. Implemented in the shared shell. Stop for visual review before UI-03 Health. Optional hosted design requests 2 of 2 used, zero remaining. No hosted fallback.

Changed web/main.tsx, web/ui/Shell.tsx, web/Career.tsx, web/career.css, web/careerDemo.ts, tests/main.ts and docs/DESIGN.md. Demo Career loads six synthetic applications on demand. Search and stage filters, compact mobile rows, detail drawer and interview timelines. Career entries opens the existing planner list. Non-demo users retain the existing list. No server, schema, dependency or NAS changes.

Local checks passed: npm run checkpoint, targeted browser tests/main.ts after fixing the Stage selector, npm run build, npm test and BROWSER_TEST=1 npm test (3 each, Windows Edge). Used a test copy with server and test port 3101 to preserve the live demo on 3000. Verified no horizontal overflow, empty filters, direct and referral rounds for one Northstar posting, keyboard switching and Escape focus restoration. Linux Chromium unavailable (no WSL distribution). NAS and production database untested.

Review this commit (git log -1 -- CHECKPOINT.md). Evidence: .git/ui-02/live/{career,rounds}-{375,1320}.png at 900px height. Open Career in the local demo and inspect Northstar, including the separate Direct and Referral timelines. Next action after review: start UI-03 from docs/BUILD.md.

Applications are read-only samples using a fixed December scenario. Career persistence belongs to functional slice 03. Demo resets on stop. After UI-04 start slice 02 with the moved workday regression. Open risks include conflict recovery, invitation revocation, pagination, NAS latency and deployment hardening.
