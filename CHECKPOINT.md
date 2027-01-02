# CALM-3, THEME-1 · Health summary and themes · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: the sections with these names in SCOPE.md. GLASS-1, GLASS-2, CALM-1, CALM-2 and MOTION-1 are in the same branch. The owner said of those that they look good, except the blue dark mode.

**Built, not reviewed by the owner.** Not on the NAS, no pull request.

- **CALM-3.** One figure and a short note for each line of the Health summary (`web/features/health/summary.ts`). A finished block and its log are told once.
- **THEME-1.** Black (the default), Light, Evening and Sunset, chosen in More (`web/ui/theme.ts`, `ThemeChoice.tsx`, `tokens.css`). Black was the owner's choice. Sunset has eight pictures from `scripts/sunset.py`.

No change to records, requests, the database or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**Checks.** `npm run check`, build and bundle limits (raised, reason in the script) pass. Unit tests 265 of 265, server tests 139 of 139. Browser tests 202 of 209 in the full run. Two of the seven failures expected the earlier look: they were updated and their files pass (14 of 14, with glass). "A week from long ago can be copied" failed once and passed 15 repeats, so its cause is open. The other four are old.

**Old failures, seen also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer".

Text contrast of Black and Sunset was measured on a phone for Today, Planner and Progress, Sunset on all eight scenes. It meets AA, apart from arrows beside the week in Planner on four Sunset scenes (4.0 to 4.3, above the 3 that a sign needs).

**Risks.** Not seen on a real iPhone: the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: the owner looks at the themes and the summary, then decides on a pull request and the NAS.
