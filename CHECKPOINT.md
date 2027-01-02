# BLOCK-1 · From, to and repeat · 2 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. Scope: SCOPE.md. Earlier slices of the redesign are in the same branch.

**BLOCK-1, built.** Not pushed. From and to in entries, templates and interviews (`web/ui/FromTo.tsx`). Repeat for tasks and time blocks until a date, with their workout (`web/features/planner/repeatTask.ts`, `RepeatEntry.tsx`). Remove stands above the save bar, also for later ones.

**WEEK-1, built.** Plan week shows one day at a time, chosen from a strip, with "+ Add" on the day and the tools below (`web/features/week`). Pushed as `2c357a8`.

**CALM-4, built.** Pushed as `aac2eb4`: one choice of views, routine chips, one check box.

**REHAB-3, built.** Wrist drawings and amounts as figures. Pushed with CALM-4. The owner should compare the drawings with their physiotherapist's exercises.

**On the NAS.** `e341bc6` ended with DONE on 2 January 2027. A picture from the owner shows a newer one. Which one, its DONE and recent entries are not confirmed.

**NOTE-1.** Built and on the NAS. How to connect: docs/WEEKLY_MCP.md. No live ChatGPT was tried.

No change to records or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**Checks.** `npm run check`, build and bundle limits pass. Unit and server tests: 413 pass, one skipped without PostgreSQL. Full browser run: 212 of 220. Four are the old failures below. Two expected the old form and were updated. Two (a vegetarian day, a capture conflict) failed once and passed in three later runs. All four pass now.

**Old failures, seen also on `main` in this container:** both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer".

**Risks.** Very many copies with several topics each can pass the limit of 500 records in a save. Not seen on a real iPhone: the new check box, the bar after typing, pulling a sheet down, and the speed of blur with fades. Google Calendar needs a Google key on the server before it can connect.

Next: the owner looks at the form, decides on a push and the next NAS release, and confirms the release that runs now.
