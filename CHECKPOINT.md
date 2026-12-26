# Deeksha handoff - functional slice 02B Weekly planning

02B complete, awaiting Codex review. Slices 01, 02, 03, 02A and UI-01 to UI-04 done. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

- web/week.ts: a draft holds only the person's choices and applies to the latest data. IDs come from day and slot, so repeating a copy or template adds nothing.
- web/WeekPlan.tsx: Planner, Plan week. Preview, copy an earlier week, add templates, swap, leave out, discard, confirm. Shows missing, same-time and free stretches.
- Copies take time blocks and routines, not tasks, goals, notes, states, day modes or interview preparation. Routines (as they are now) and topics come along. Past days are never filled.
- src/track.ts `writeBoth`, src/server.ts `/save` with optional `changes`: blocks and records land together.
- web/main.tsx: a conflict loads the latest version, keeps the draft and says when the same entry changed.
- scripts/demo.mjs: two synthetic weeks, a reduced day, an interview.

Tests: tests/week.ts, tests/main.ts (cancel, swap, confirm twice, second-device conflicts, 375 and 1320 px). Build and all tests passed on Linux Chromium. The same run passed 26 of 26 on Windows Edge.

Not tested: NAS, production PostgreSQL, Safari, real phones.

Risks: an unconfirmed week is lost on reload. Swaps exchange start times only. Expected blocks come from the Rest template. Unused uploads consume quota. Movement variants are simplified.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review of 02B. After user approval start 04 (scope 5).
