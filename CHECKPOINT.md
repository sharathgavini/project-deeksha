# REVIEW-1 and TIDY-1 · Review fixes and folders · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: the sections with these names in SCOPE.md. GLASS-1, GLASS-2, CALM-1, CALM-2 and MOTION-1 are in the same branch. The owner said of those that they look good, except the blue dark mode.

**Built, not reviewed by the owner.** Not on the NAS, no pull request.

- **CALM-3.** One figure and a short note for each line of the Health summary (`web/features/health/summary.ts`). A finished block and its log are told once.
- **THEME-1.** Black (the default), Light, Evening and Sunset, chosen in More (`web/ui/theme/theme.ts`, `ThemeChoice.tsx`, `tokens.css`). Black was the owner's choice. Sunset has eight pictures from `scripts/sunset.py`.

No change to records, requests, the database or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**REVIEW-1, built.** The seven faults a code review found are fixed, each with a test that fails on the old code: More sheet, sign out everywhere, goal pace, other devices, unlogged workouts, vegetarian days on a phone, dock over the save bar (scope "REVIEW-1").

**TIDY-1, built.** Styles of one screen left `web/ui/calm.css`. `web/ui/theme`, `web/ui/motion`, and the food pieces in `web/features/nutrition`. 216 pictures of the screens show no change but a flicker beside the sun that two runs of one build show too.

**Checks.** `npm run check`, build and bundle limits pass. Unit and server tests 406 of 406. Browser tests 210 of 214. The four failures are the old ones.

**Old failures, seen also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer".

Text contrast of Black and Sunset was measured on a phone for Today, Planner and Progress, Sunset on all eight scenes. It meets AA, apart from arrows beside the week in Planner on four Sunset scenes (4.0 to 4.3, above the 3 that a sign needs).

**Risks.** Not seen on a real iPhone: the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: NOTE-1 once the owner agrees (scope). The owner also decides on a pull request and the NAS.
