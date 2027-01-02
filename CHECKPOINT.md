# REHAB-3 · Exercises at a glance · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: SCOPE.md. GLASS-1, GLASS-2, CALM-1, CALM-2 and MOTION-1 are in the same branch.

**REHAB-3, built.** No button cuts its name. Wrist work for extensors and flexors is drawn close up (`web/features/exercises/wrist.ts`, `WristIcon.tsx`). Amounts are figures (`web/features/agenda/StepFigures.tsx`). Not on the NAS, not pushed.

**On the NAS.** `e341bc6`, installed by the owner on 2 January 2027, ended with DONE. The owner is still checking the entries.

**NOTE-1, built.** An assistant reads `get_daily_digest` and writes `save_daily_note` (`src/planning/dailyNote.ts`). The switch is in Access, under Assistants. How to connect: docs/WEEKLY_MCP.md. Open: no live ChatGPT was tried, neither a daily task nor a write without a question.

**On the NAS, no pull request.**

- **CALM-3.** One figure and a short note for each line of the Health summary (`web/features/health/summary.ts`).
- **THEME-1.** Black (the default), Light, Evening and Sunset, chosen in More (`web/ui/theme/theme.ts`, `ThemeChoice.tsx`, `tokens.css`). Black was the owner's choice.

No change to records or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**REVIEW-1, built.** Seven faults from a code review, each with a test that fails on the old code.

**TIDY-1, built.** Styles beside their screens, `web/ui/theme` and `web/ui/motion`.

**Checks.** `npm run check`, build and bundle limits pass. Unit and server tests: 411 pass, one skipped without PostgreSQL. The full browser run is not finished. So far "food that was not planned is logged in Meals" failed in it and is being looked at.

**Old failures, seen also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer".

Text contrast of Black and Sunset was measured on a phone for Today, Planner and Progress, Sunset on all eight scenes. It meets AA, apart from arrows beside the week in Planner on four Sunset scenes (4.0 to 4.3, above the 3 that a sign needs).

**Risks.** Not seen on a real iPhone: the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: finish the browser run, then the owner says yes to a push and a new NAS release, and tries a note from ChatGPT.
