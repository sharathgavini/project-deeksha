# Deeksha handoff - UI-04 Ember review

UI-04 technical review complete. User approved Health. Shared Ember inventory frozen in docs/DESIGN.md. Combined user sign-off pending. Stop for visual review. Manual hosted design allowance 2 of 2 used, zero remaining. No hosted fallback.

Changed tests/main.ts, web/main.tsx, web/ui/Shell.tsx, web/style.css, web/career.css, web/health.css and docs/DESIGN.md. Fixed primary hover contrast, save errors obscuring labels, active More navigation, drawer headings and Next up consistency. Demo preview shortcuts require demo=true. Production Career and Health planner entries remain accessible through More. No server, dependency, persistence or NAS changes.

Passed npm run checkpoint, targeted tests/main.ts with Edge, npm run build, npm test and BROWSER_TEST=1 npm test (3 each). First hover contrast assertion reproduced the defect. Final checks passed. Test copy used server/test port 3101 instead of 3000 to preserve the local demo. Same synthetic records at 375, 768 and 1320px, visible touch targets, overflow, focus, error recovery, missing vs zero and simulated non-demo read response. Windows Edge only. Linux Chromium unavailable (no WSL distribution), production database and NAS untested.

Local evidence: .git/ui-04/index.html and PNGs listed in docs/DESIGN.md. Review commit via git log -1 -- CHECKPOINT.md. Career applications and Health metrics remain samples. Demo meals reset on refresh.

After review start functional slice 02 in tests/main.ts and web/plan.ts. Reproduce an explicitly moved workday entry being duplicated when regenerating its original date. Add a stable occurrence key. Never automatically shift appointments. Career stage editing remains in functional 03, Health persistence in 04. Other risks: conflict recovery, invitation revocation, pagination, NAS latency and deployment hardening.
