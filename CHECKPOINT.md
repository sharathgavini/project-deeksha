# CALM-4 · The Planner screens that were left out · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: SCOPE.md. Earlier slices of the redesign are in the same branch.

**CALM-4, built.** Not pushed, not on the NAS.

- Entries, Plan week and Templates are one choice (`web/features/planner/PlannerViews.tsx`). Template entries stand one to a line.
- A new entry starts from a saved routine by one tap (`web/features/agenda/RoutineStart.tsx`).
- Plan week has no idle save bar, and folds away what fills or changes it (`web/features/week`).
- One drawn check box everywhere (`web/style.css`). A form does not repeat the name of its drawer (`web/ui/Drawer.tsx`).
- `snapshot` in `tests/helpers/app.ts` fails when a button cuts its words.

**REHAB-3, built.** Wrist drawings and amounts as figures. Not pushed, not on the NAS. The owner should compare the drawings with their physiotherapist's exercises.

**On the NAS.** `e341bc6`, installed by the owner on 2 January 2027, ended with DONE. The owner has not yet confirmed that recent entries are there.

**NOTE-1.** Built and on the NAS. How to connect: docs/WEEKLY_MCP.md. No live ChatGPT was tried.

No change to records or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**Checks.** `npm run check`, build and bundle limits pass. Unit and server tests: 411 pass, one skipped without PostgreSQL. Full browser run: 215 of 219 pass, and the four others are the old failures below. After it only styles changed (Progress up to 400 pixels, dead Planner rules), and the tests of those screens passed again.

**Old failures, seen also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer".

**Risks.** Not seen on a real iPhone: the new check box, the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: the owner looks at the pictures, then says yes to a push and a new NAS release.
