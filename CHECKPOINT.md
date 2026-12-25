# Deeksha handoff - UI-03 Health

Active UI-03 implemented. Stop for visual review of Health. Next action after approval: UI-04 combined review in docs/BUILD.md. Keep Career stage editing in functional slice 03. Ember selected for Today and Career mock approved. Manual optional hosted design requests 2 of 2 used, zero remaining. Local checks only. No hosted fallback.

Changed web/Health.tsx, web/health.css, web/main.tsx, web/style.css, web/ui/{Shell.tsx,Drawer.tsx,drawer.css}, web/Career.tsx, web/career.css, tests/main.ts and docs/DESIGN.md. Reused Career drawer and shared form fields. Demo-only metrics, seven-day cycling trend with text equivalents, meal list and portion form. Demo meals survive screen switches but reset on refresh. Health entries still opens planner data. Non-demo users retain their existing list. No dependencies, server or NAS settings changed.

Passed npm run checkpoint, targeted browser tests/main.ts, npm run build, npm test and BROWSER_TEST=1 npm test (3 each on Windows Edge). Test copy used port 3101 instead of 3000 to preserve the running demo. Verified missing vs zero, invalid quantity correction, 125.5 ml on mobile, focus return, navigation, and Career and Today regressions. No Linux Chromium (no WSL distribution), production database or NAS verification.

Evidence for this commit (git log -1 -- CHECKPOINT.md): .git/ui-03/health-{mobile,form}.png at 375x900 and health-desktop.png at 1320x900. Open Health in the local demo for review.

Production health persistence belongs to functional slice 04. After UI-04 start slice 02 with the moved workday regression. Other risks: draft conflict recovery, invitation revocation, pagination, NAS latency and deployment hardening.
