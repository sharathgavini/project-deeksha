# Decisions and case studies

Evidence for the final `docs/SYSTEM_DESIGN.md`. Each entry says what was recorded at the time. Where an alternative was not written down when the choice was made, the entry says so.

## ENG-02A · Protect behavior before moving code

- **Problem.** The large refactors would rest on one browser test, and most Progress calculations had no test.
- **Constraints.** No new dependency, and the same command on Windows and Linux.
- **Chosen.** Tests with plain inputs for every measure, one browser scenario that runs alone, a check of the demo script, and one schema list used by the server and the tests.
- **Evidence.** An independent reviewer changed `progressMetrics.ts` in 43 ways. The first version of the tests noticed 22. The missing protein, comparison, rehab and strength cases were then added.
- **Lesson.** Coverage by name is not coverage of rules. Breaking the code on purpose shows which rules are unprotected.
- **Source.** `tests/unit/progress/`, `src/schema.ts`, commits f1bfa19 and 022ae19.

## ENG-03 · Feature folders, moved by a program

- **Problem.** Sixteen screens sat in one folder. `main.tsx` held 1,082 lines of requests, state and markup.
- **Requirements.** Same screens, same lazy loading, same order of styles, no circular imports.
- **Alternatives.** Moving files by hand, or leaving re-exports behind at the old paths. By hand invites silent edits. Old paths would hide who depends on what.
- **Chosen.** A throwaway script moved whole declarations with the TypeScript compiler and wrote the imports. Hand-written changes came in later commits.
- **Evidence.** The styles of the built app are the same bytes. 320 screens (two widths, both themes) were compared before and after. The few that differed also differed between two runs of the old version, because parts of them load a moment later.
- **Trade-off.** More files and longer import lists, for areas that can be read and tested alone.
- **Source.** Commits 14fac9e, 8ecc101, a49e544 and 431306e.

## ENG-03 · A slow answer must not hide a newer change

- **Problem.** After a failed grocery tick the app reads everything again. That read can finish after a newer save and replace it on screen.
- **Constraint.** The account and the household have separate counters. Joining a household and uploading a file raise neither.
- **First attempt.** Compare the counters and keep the newer part. The review found it incomplete: a household that was just left came back, because no counter showed it was old.
- **Chosen.** Count changes on screen. If the count moved while the read was on its way, read again, at most three times. The counters stay as a second guard.
- **Fundamental idea.** Version numbers order only the changes that raise them. For anything else the reader has to notice that its own view changed, as in optimistic concurrency control.
- **Failure mode.** After three reads with changes during each, the last answer is used and the counters decide.
- **Source.** `readSettled` and `afterRead` in `web/app/accountState.ts`, `tests/unit/app.test.ts`.

## ENG-04 · One place decides who is asking

- **Problem.** One callback of 307 lines handled files, sessions, uploads, six kinds of saves and errors. It connected and listened on import, so a test had to start a process.
- **Requirements.** The same answers, headers and statements. No new framework or service.
- **Alternatives.** Express or another router was ruled out by the brief: no new framework. A class per area would hold only the database, which a function argument already does.
- **Chosen.** `createApp(query, settings)` checks origin, session and size, then passes an owner to a table of typed handlers. Each area returns a status and a body and never sees the request.
- **Evidence.** 208 requests went to the old and the new server, covering sign-in, conflicts, two people sharing, uploads and ranges. Status, headers and bodies differed only in 24 answers, all intended: malformed or empty bodies and one missing asset.
- **Trade-off.** Media keeps access to the raw request, because it streams.
- **Source.** `src/app.ts`, `src/http.ts`, `tests/integration/server.test.ts`.

## ENG-04 · Types and checks that cannot drift apart

- **Problem.** The type of a record and the check for it were written separately and had already diverged for a planned meal (AQ-25).
- **Alternatives.** A schema library would derive one from the other, at the cost of a dependency in the browser and a rewrite of every rule.
- **Chosen.** `shape<T>` asks for one check for every field of `T`. The rules themselves did not change.
- **Evidence.** The compiler named both known differences at once. 89,274 altered records gave the same verdict from the old and the new checks, for all 27 kinds.
- **Limit.** It compares names, not meaning. A text check on a number still compiles.
- **Source.** `src/contracts/checks.ts`.

## ENG-05 · Browser scenarios that do not need each other

- **Problem.** One browser callback of about 2,500 lines ran every workflow with shared state. A failure early on hid everything after it, one scenario could not run alone, and results depended on the real date.
- **Constraints.** No new dependency, no test database to install, and every old scenario kept.
- **Chosen.** Each scenario joins with a new account, seeds its records over the API and gets its own browser context. A file shares one server with an in-memory database and one browser. Node runs the files side by side. Every page starts at ten on a fixed day.
- **Why not a server per scenario.** Accounts are already isolated by owner, which is what the app promises. Sharing a server also tests that promise. A new database for each of 42 scenarios would add start time and prove nothing more.
- **Evidence.** The old browser test took about 100 seconds on the development machine and stopped at its first failure. The 42 scenarios take about 60 seconds there and one file a few seconds. They also pass on a Sunday and on the last day of a year.
- **Found on the way.** Running steps alone showed hidden dependencies: a swap that needed the copy made by an earlier step, and an assertion that relied on the order in which two accounts were created.
- **Trade-off.** More seeding code, and a second path (the API) that must stay valid. The seeds pass the same checks as the app.
- **Source.** `tests/helpers/app.ts`, `tests/e2e/`, [TESTING.md](TESTING.md).

## ENG-06 · Checks that run with one command

- **Problem.** Folder rules, formatting and sizes were written down and checked by hand.
- **Constraint.** New development packages only with a reason.
- **Chosen.** Prettier and TypeScript were there. The import rules and the size limits are two short scripts. One package was added, oxlint, because neither TypeScript nor a test notices a React hook that runs conditionally or misses a value it depends on.
- **Alternative.** ESLint with the React and TypeScript plugins finds the same, with several packages and their settings.
- **Evidence.** Each check was seen to fail: a badly formatted file, a conditional hook, an import from `web/shared` into `web/ui`. oxlint found two hooks that relied on tolerated shortcuts, and no defect.
- **Limit.** Accessibility rules stay off. They asked for other markup in dozens of places, which would change approved screens.
- **Source.** `scripts/structure.ts`, `scripts/bundle.ts`, `.oxlintrc.json`, `tests/unit/structure.test.ts`.

## FIX-01 · The date of a log belongs to the person

- **Problem.** Ticking a step wrote today as its date. Two taps on an old session moved its sets into this week, and with them totals, goals and "last time".
- **Chosen.** A log keeps its date through every tick, skip and correction. Only the date field changes it. A first log goes to the day of its block, or to today when that day is still to come.
- **Trade-off.** Doing an old block late now records the day of the block, unless the date is edited. The form shows the date before saving. A tick does not.
- **Limit.** Dates that moved before the fix cannot be found or restored, because the old value was overwritten.
- **Source.** `logDay` in `web/features/agenda/steps.ts`.

## FIX-01 · A block is one session, whatever happened to its plan

- **Problem.** Replacing a plan archives it. Health read every plan, Progress only those in use, so a lift counted on one screen and not on the other. Counting archived plans everywhere would have been wrong in the other way: a block done again with its new plan would count twice.
- **Chosen.** Work in one block on one day is one session. A replaced plan takes part when something in it is done or partly done. What was only skipped or pending in it is no longer prescribed.
- **Rehab.** Each plan is judged by the rule that was there: done when every exercise is done. The plan in use takes over what was done in the ones before it, and the session shows the plan that got furthest. For the count of prescribed exercises, one that both plans hold is due once. What counts as completed rehab is still open (F10).
- **Moved blocks.** A plan in use follows its block. When the block moved before the plan was replaced, work done before the new day stays on the day it was done, so doing the block again is a second session. Work done on or after the new day stays with the block.
- **Last time.** The form of an exercise fills in and compares with the session before its own, found by the grouping that Health uses. The log being edited takes its place in that list on the date in the form, also before it is saved. Leaving out only the current plan, as before, found the replaced plan of the same session. Health lists Gym and Rehab apart. The form looks at both, so an exercise that changed category keeps its last time.
- **By log or by block.** Exercises are dated by their logs, so one block done over two days holds two entries of an exercise if it was done on both. Goals and rehab count that block once.
- **Alternatives.** Copying logs into the new plan would invent a record of something done under other instructions. Asking what to do on every replacement puts the burden on the person, and does nothing for plans already replaced.
- **Compatibility.** Nothing stored changed. History that was hidden shows again.
- **Trade-off.** Finishing a plan and then attaching another one leaves the block finished in Progress, while Health lists the new exercises as not logged.
- **Source.** `sessionsOf`, `exercises` and `lastSession` in `web/features/health/sessions.ts`, `tests/unit/replacedPlans.test.ts`.

## ENG-07 · A window and what belongs to it

- **Problem.** Each start, conflict and household change read everything ever saved. After five years one read used up the 384 MiB of PostgreSQL.
- **Constraint.** The same limits, no new service, no destructive migration, and no figure that is less exact because older rows are not here.
- **Chosen.** The page starts with eight weeks, all that is ahead and all that is in use. A screen that looks further back asks for those days, for pages of a list, or for a figure that the server works out. A row always comes with the rows it needs.
- **Why eight weeks.** Progress compares eight weeks, so its first view needs no second request. Pending tasks come whatever their day, because the page of today shows them.
- **Alternatives.** Paging `/read` alone keeps the server alive and still fills the browser. Compression leaves the memory as it is. A cache or a second service was ruled out. Summary tables would be fast, and would have to be kept right with every edit of an old log.
- **Trade-off.** Older screens wait for an answer, about 5 to 40 ms on the server and 100 ms for the list of exercises, and can fail on their own, so each has a loading state and a Retry. The page has to combine answers of different ages.
- **Source.** `src/selections.ts`, `src/rows.ts`, `web/shared/history.ts`.

## ENG-07 · A place in the order, not a page number

- **Chosen.** A page continues after the last row it held, by day, time and ID. The cursor is signed with a hash of the request, so it cannot be used for another one. The hash prevents mistakes. Who may read what is decided by the session on every page.
- **Alternative.** `OFFSET` reads all skipped rows again, and shows a row twice or never when one is added in between.
- **Limits of a page.** 5,000 rows or 1.5 million characters, whichever comes first. PostgreSQL adds up stored sizes before it opens a body, so a page of long notes does not open all of them.
- **Changes in between.** Every page carries the revision. The start is read again when it changes on the way. Older rows are read again once the account is newer.

## ENG-07 · What a page may save when it does not hold everything

- **Problem.** The page used to know every row, so "no sleep logged for that night" was true. Now it can mean "not loaded", and the fixed ID of a night would replace the old one.
- **Chosen.** A save names the rows that the page believes are new (`fresh`). If one exists, the answer is 409 and nothing is written. For rows from an older answer it sends the revision of that answer.
- **Compatibility.** Both fields are optional, and stored rows did not change. `/read` and the poll of the household now need the first day. A page that was open during the update would otherwise take eight weeks for all there is. It is refused and has to be reloaded.

## ENG-07 · Queries that do not depend on statistics

- **Problem.** Two queries took 7 and 11 s on five years of rows that PostgreSQL had not analyzed yet, which is the state right after an import. With statistics they took 50 and 80 ms. The first benchmark ran `ANALYZE` before it measured and so did not show this. A look at the memory of the browser did.
- **Chosen.** One pass with a window function instead of a join, and a lookup by key for each log. Both take about 0.2 s without statistics.
- **Trade-off.** With statistics the list of exercises became slower, about 80 to 130 ms in the in-memory database. A plan that is never bad was worth more than the best one.
- **Source.** `topics` in `src/account.ts`, `summaries` in `src/exerciseHistory.ts`.

## ENG-07 · An export that nobody holds

- **Problem.** The export was built in the page from everything it held.
- **Chosen.** `GET /export` reads with a database cursor in one read-only snapshot, 200 rows at a time, and waits when the reader is slow.
- **Trade-off.** It keeps a connection while it runs, so there are at most two, for at most 15 minutes. A third is refused, which the browser shows as a failed download.
- **Source.** `src/export.ts`, `snapshot` in `src/database.ts`.

## Case study · A dropped connection that ended the server

- **Symptom.** In the ENG-02 review, closing an idle database connection stopped the whole process.
- **Root cause.** `pg.Pool` emits `error` for idle connections. An event of that name without a listener throws in Node.
- **Fix.** One listener that logs. The pool replaces the connection on the next question.
- **Regression test.** A socket server that speaks just enough of the PostgreSQL protocol, then hangs up. No Docker or real database is needed.
- **Second finding.** The first version of the log took its source line from the raw stack, which begins with the message. The review showed that a crafted message could reach the log. The message is now cut off first.
- **Source.** `src/database.ts`, `src/log.ts`, `tests/integration/server.test.ts`.
