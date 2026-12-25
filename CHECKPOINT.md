# Deeksha handoff - UI-01 Ember

User selected original 01 Ember as final. UI-01 implemented. Stop for visual review of Today. Next requested slice would be UI-02, Career. Manual optional hosted design allowance remains 2 of 2 used, zero remaining. Local checks only, no hosted fallback.

Changed docs/DESIGN.md, web/main.tsx, web/style.css, web/ui/{Agenda.tsx,Shell.tsx,Controls.tsx,tokens.css}, tests/main.ts. Top navigation, expandable capture and search, unboxed Next up with neutral scheduled time and burnt-orange colon, responsive agenda. Dark default, persisted light option. No dependencies, server, planner, database or NAS settings changed.

Passed npm run checkpoint, targeted minimum day, npm run build, npm test (3) and BROWSER_TEST=1 npm test (3, Windows Edge). Test copy used port 3101 instead of 3000 to preserve the open demo. No Linux Chromium (no WSL distribution), NAS or production database verification.

Review evidence for this commit (git log -1 -- CHECKPOINT.md): .git/ui-01/ember/{empty,mobile}.png at 375x800, {desktop,light}.png at 1320x900. Synthetic workday, completed first item advancing Next up, Minimum mode, failed edit and retry, late meeting with long title, reload, capture conflict and retry. Review live implementation against 01 in .git/ui-01/accents/orange.png.

Open risks: draft conflict recovery, invitation revocation, large reads, NAS latency and deployment hardening. Demo resets on stop. Specialized modules pending. After UI-04 start slice 02 with moved workday regression. Never shift appointments automatically.
