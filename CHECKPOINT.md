# Deeksha handoff - UI-01 visual review pending

Active ID UI-01. Stop for human review of Today before UI-02. One candidate, no approved decisions yet. Manual UI budget counts this requested design pass as 1 of 2, with 1 remaining. No hosted fallback or additional model calls.

Changed web/main.tsx, web/style.css and web/ui/{tokens.css,Shell.tsx,Agenda.tsx,Controls.tsx} for shared layout, navigation, fields, capture, feedback, next pending item and agenda. Extended tests/main.ts. No planner, server, database, dependency or NAS limit changes.

Local checks passed on Windows with Node 24.14: npm run checkpoint, targeted minimum day, npm run build, npm test (3), BROWSER_TEST=1 npm test (3, headless Edge). Fixed ambiguous browser selectors, separator encoding and More alignment during review. Linux Chromium skipped because no WSL distribution is installed. No live NAS, production database, model, or deployment tested.

Review evidence for this commit (git log -1 -- CHECKPOINT.md): local .git/ui-01/empty.png and mobile.png at 375x800, desktop.png at 1320x900 full page. Regenerate with UI_EVIDENCE and BROWSER_TEST=1 after building. Synthetic empty account, full workday, Minimum mode, late meeting with long title, edit failure and retry, reload, capture conflict and Inbox. Next action: review spacing, first pending item semantics, capture placement, agenda and mobile navigation. Record decision in docs/DESIGN.md.

Open risks: draft recovery after conflicts, invitation revocation, large-read pagination, NAS disk latency and deployment hardening. Demo resets on stop. Specialized modules pending. After UI-04, slice 02 needs a failing test for moved workday entries before adding stable occurrence keys. Never shift appointments automatically.
