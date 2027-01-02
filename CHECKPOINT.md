# CALM-1, CALM-2, MOTION-1 · Calm screens, fluid graphs · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: the sections with these names in SCOPE.md. GLASS-1 and GLASS-2 are in the same branch.

**Built, not reviewed by the owner.** Not on the NAS, no pull request.

Changed: the block and its editor (`web/features/agenda`, `web/features/planner`), every screen on a phone (`web/ui/calm.css`), Access in four parts (`web/app/Access.tsx`), the More sheet, redrawn dark scenes, graphs and insights (`web/features/progress`), movement (`web/ui/motion.ts`). On a phone `main` scrolls, not the page, so the bar cannot move. No change to records, requests, the database or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**Checks.** `npm run check`, build and bundle limits (raised, reason in the script) pass. Unit tests 263 of 263, server tests 139 of 139. Browser tests 204 of 208; then the affected files again after a last layout fix.

**Old failures, also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer". Seen once under load, not repeated in 18 tries: "everything is there after the server starts again", "unfinished tasks wait in a line".

Text contrast was measured on all eight scenes in both themes on a phone and meets AA.

**Risks.** Not seen on a real iPhone: the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: the owner looks at it on a phone and a computer, then decides on a pull request and the NAS.
