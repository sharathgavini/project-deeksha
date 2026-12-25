# Deeksha handoff - functional slice 02A Agenda details

Slices 01, 02, 03 and UI-01 to UI-04 complete and reviewed. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

02A follow-up awaiting review. Four fixes and one example icon implemented. Expanded requirement pending.

1. web/track.ts appointments keeps every scheduled interview at its own IST time, linked or not. web/BlockDetails.tsx shows Cancelled, Archived or another outcome and offers Join only while the round is scheduled.
2. stepsFrom in web/track.ts keeps the library item ID unless the step name changes, including archived items and namesakes. web/Routines.tsx uses it.
3. web/main.tsx and web/ui/Agenda.tsx offer due recalls as the next action before optional blocks and on empty days. The completion line counts recalls left.
4. settled in src/trackTypes.ts finds rounds saved with a skipped or unconfirmed clock time. Career, details and the agenda show "Check time" and allow Edit. Calendar export and Archive wait until the time is corrected.
5. web/ui/StepIcon.tsx draws the loop, styled in web/career.css. Static with reduced motion.

Blocks are still completed explicitly.

Tests: tests/agenda.ts and tests/main.ts cover each item, written first and seen failing. Build, npm test and the browser run passed on Linux Chromium, Node 22. The same run passed 14 of 14 on Windows with Edge, Node 24.

Not tested: live NAS, production PostgreSQL, calendar file import.

Remaining risks: conflicts still lose drafts on reload, so protect drafts before large weekly edits in 02B. A scheduled interview stays pending in Today until its outcome is set in Career. Large reads include all records. Templates do not attach routines automatically. The icon matches the exact step title "Seated row". Older URL keys may need migration before deployment.

After every iteration update this file first, then the CLAUDE.md handoff line.

Docs only. Updated SCOPE.md, docs/BUILD.md, docs/DESIGN.md, CHECKPOINT.md and CLAUDE.md. Ran npm run checkpoint and git diff --check. No app tests rerun.

Next: Claude to implement the approved 02A demonstration selector for every Gym and Rehab exercise. Suggest locally, preview, choose, upload privately or skip. Persist by ID and preserve dated plans. Test owner isolation and reduced motion. Stop before 02B.