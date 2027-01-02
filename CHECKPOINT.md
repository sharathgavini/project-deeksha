# WEEK-1 · A simple Plan week · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: SCOPE.md. Earlier slices of the redesign are in the same branch.

**WEEK-1, built.** Plan week shows one day at a time, chosen from a strip, with "+ Add" on the day and the tools below (`web/features/week`). Not pushed, not on the NAS.

**CALM-4, built.** Pushed as `aac2eb4`. The owner is installing it on the NAS, no DONE reported yet.

- Entries, Plan week and Templates are one choice (`web/features/planner/PlannerViews.tsx`). Template entries stand one to a line.
- A new entry starts from a saved routine by one tap (`web/features/agenda/RoutineStart.tsx`).
- One drawn check box everywhere (`web/style.css`). A form does not repeat the name of its drawer (`web/ui/Drawer.tsx`).
- `snapshot` in `tests/helpers/app.ts` fails when a button cuts its words.

**REHAB-3, built.** Wrist drawings and amounts as figures. Pushed with CALM-4. The owner should compare the drawings with their physiotherapist's exercises.

**On the NAS.** `e341bc6`, installed by the owner on 2 January 2027, ended with DONE. The owner has not yet confirmed that recent entries are there.

**NOTE-1.** Built and on the NAS. How to connect: docs/WEEKLY_MCP.md. No live ChatGPT was tried.

No change to records or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**Checks.** `npm run check`, build and bundle limits pass. Unit and server tests: 411 pass, one skipped without PostgreSQL. Full browser run: 214 of 219. Four are the old failures below. The fifth, a copied week, had to choose its day in the new view and passes since.

**Old failures, seen also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer".

**Risks.** Not seen on a real iPhone: the new check box, the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: the owner reports DONE or FAILED for `aac2eb4`, looks at Plan week, then decides on a push and the next NAS release.
