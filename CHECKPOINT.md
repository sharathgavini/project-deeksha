# NOTE-1 · Daily note from an assistant · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: SCOPE.md. GLASS-1, GLASS-2, CALM-1, CALM-2 and MOTION-1 are in the same branch.

**NOTE-1, built.** An assistant reads `get_daily_digest` and writes `save_daily_note` (`src/planning/dailyNote.ts`). The card is `web/features/progress/DailyNoteCard.tsx`, the switch is in Access, under Assistants. The new table `daily_notes` is added on start. Nothing else reads it. How to connect: docs/WEEKLY_MCP.md. Open: no live ChatGPT was tried, neither a daily task nor a write without a question.

**Built, not reviewed by the owner.** Not on the NAS, no pull request.

- **CALM-3.** One figure and a short note for each line of the Health summary (`web/features/health/summary.ts`).
- **THEME-1.** Black (the default), Light, Evening and Sunset, chosen in More (`web/ui/theme/theme.ts`, `ThemeChoice.tsx`, `tokens.css`). Black was the owner's choice.

No change to records or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**REVIEW-1, built.** Seven faults from a code review, each with a test that fails on the old code.

**TIDY-1, built.** Styles beside their screens, `web/ui/theme` and `web/ui/motion`.

**Checks.** `npm run check`, build and bundle limits pass. Unit and server tests 409 of 409. Browser tests 210 of 215: the four old failures, and "what is saved or fails is told", which failed once while two suites ran together and then passed five times alone.

**Old failures, seen also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer".

Text contrast of Black and Sunset was measured on a phone for Today, Planner and Progress, Sunset on all eight scenes. It meets AA, apart from arrows beside the week in Planner on four Sunset scenes (4.0 to 4.3, above the 3 that a sign needs).

**Risks.** Not seen on a real iPhone: the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: the owner connects ChatGPT and tries a note, then decides on a pull request and the NAS.
