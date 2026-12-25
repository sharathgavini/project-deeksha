# Deeksha handoff - UI-01 palette review

Active ID UI-01. Stop for visual review before UI-02. User rejected green and requested dark mode. Graphite surfaces, soft white text and a blue accent are proposed, pending approval. Light mode is optional. Browser-local selection persists where storage is available. Manual UI budget: 2 of 2 design requests counted including this user-directed revision, zero remaining. No hosted fallback or additional model calls.

Changed web/ui/tokens.css, web/ui/Shell.tsx, web/ui/Agenda.tsx, web/style.css, web/main.tsx, docs/DESIGN.md and tests/main.ts. Removed decorative artwork and switched display type to the system sans. No planner, dependency, server or NAS changes.

Passed on Windows: npm run checkpoint, targeted minimum day, npm run build, npm test and BROWSER_TEST=1 npm test (3 each, Edge). Tests ran from a local copy with only the test origin and server listen port changed to 3101 to preserve the running demo on 3000. Covered default dark mode, light preference across reload, switching back, workday generation, editing, long names, capture and save errors. Linux Chromium skipped (no WSL distribution). Live NAS untested.

Evidence for this commit (git log -1 -- CHECKPOINT.md): .git/ui-01/theme/desktop.png and light.png at 1320x900 full page, empty.png and mobile.png at 375x800. Synthetic empty and Minimum days with late meeting. Next: review blue accent, text contrast and theme controls with user. Record approval or specific follow-ups in docs/DESIGN.md.

Open: conflict draft recovery, invitation revocation, pagination, NAS latency and deployment hardening. Demo resets on stop. Specialized modules pending. After UI-04, start slice 02 with the moved workday regression. Never shift appointments automatically.
