# Deeksha handoff - functional slice 02A Agenda details

Slices 01, 02, 03 and UI-01 to UI-04 complete and reviewed. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

02A follow-up complete, awaiting review. The four review fixes (461da7d, 6c5f832) stand. The demonstration selector for Gym and Rehab exercises is done.

- src/trackTypes.ts: library items store a category and a confirmed `demo`, a built-in movement or upload by ID. Plans copy the reference. A rename or later choice never changes a saved plan.
- web/moves.ts: 42 movements with aliases, each two poses of one jointed figure. web/ui/StepIcon.tsx draws them as inline SVG. Slice 04 adds more by adding a name and poses.
- web/ui/Demonstration.tsx and web/Routines.tsx: suggest, preview, pause, search, change, upload, clear, save without. Unconfirmed suggestions are never saved.
- src/media.ts and src/server.ts: private uploads in PostgreSQL, checked by content. 5 MB, 15 seconds, 100 MB per account, one upload at a time, owner-only reads in parts. The same backup covers them.
- Uploads load when visible. Reduced motion shows one still frame.
- scripts/sample.ts and demo.mjs: synthetic Gym and Rehab routines on today.

Tests: tests/agenda.ts and tests/main.ts cover aliases, no match, preview, change, decline, custom uploads, rename, reload, unchanged plans, bad or oversized files, cross-owner reads and links. Build, npm test and the browser run passed on Linux Chromium, Node 22. The same run passed 18 of 18 on Windows with Edge, Node 24.

Not tested: live NAS, production PostgreSQL, calendar import, Safari, real phone videos.

Remaining risks: the proxy must allow 5 MB requests. iPhone MOV files are refused. Unused uploads cannot be removed yet. Variants share a movement. Figures are simplified, not clinical instructions. Exercises saved before this need confirming once. Conflicts still lose drafts on reload, so fix that before large weekly edits. Older URL keys may need migration.

After every iteration update this file first, then the CLAUDE.md handoff line.

Next: stop for review of 02A. After user approval start 02B Weekly planning (scope 2, 2A, 2B).
