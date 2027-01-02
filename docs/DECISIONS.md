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
- **Chosen.** `GET /export?account=id` reads with a database cursor in one read-only snapshot, 200 rows at a time, and waits when the reader is slow.
- **Trade-off.** It keeps a connection while it runs, so there are at most two, for at most 15 minutes. A third is refused, which the browser shows as a failed download.
- **FIX-05.** Tabs share cookies. The first page pins the owner across continuation pages and revision retries. A revision alone can coincide across accounts. A successful preflight also cannot guarantee the session remains the same for a later download. The download checks the displayed account against the session before opening a snapshot. The session alone grants access. Older tabs must reload before exporting.
- **Source.** `src/export.ts`, `snapshot` in `src/database.ts`.

## Review of ENG-07 · Statistics at each start

- **Problem.** After `pg_restore` each start took 3.5 s with five years of data, until autovacuum came by about a minute later.
- **Chosen.** `ANALYZE` of four tables as the last step of the schema, at each start. A restore always ends with a start.
- **Alternatives.** Writing it into the restore instructions alone leaves it to memory. Rewriting the lookup so that no plan can be wrong would depend on details of the planner.
- **Trade-off.** A large import into a running server still waits for autovacuum, or for `ANALYZE` by hand.
- **Source.** `src/schema.ts`, "a start after a restore gives PostgreSQL the statistics it plans with" in `tests/integration/planner.test.ts`.

## FIX-02 · Removed, not deleted

- **Problem.** A task made by mistake stayed for good (F3). An entry can have a plan, logged sets, a recall or an interview behind it, and the ID of a block is what stops its template from making it again.
- **Chosen.** One column, `entries.removed`, with the day. The row and all that hangs on it stay. Lists, counts and plans leave it out, and the page offers Undo and a list to restore from.
- **Alternatives.** Deleting would break links or take logs along, and the next look at that day would make the block again. A fourth status would lose whether it had been done. A table of removed entries needs moves in both directions and a second place that reserves IDs. A JSON field could not be used by the partial indexes as simply.
- **Compatibility.** The column is added without a default, so no row is rewritten. A server from before ignores it: removed entries show again, and its saves leave the column alone, so they are hidden again after going forward. A test runs the old statements on the new table.
- **Failure modes.** A new list that forgets the condition shows removed entries. `isActive` and `openEntry` name the rule, and the tests check each list and figure that exists.
- **Updated in FIX-06.** Removed entries stay until restored or permanently deleted by the owner. There is no automatic expiry.

## FIX-02 · One block, or this one and all later ones

- **Problem.** Routine blocks come from a template on the day. Removing one block must not change the routine, and stopping a routine must not change the past.
- **Chosen.** Remove marks that block. Remove this and later ones marks it and the untouched ones ahead, and switches the slot off in every template that has it. Earlier days, and later ones that were done or logged, stay.
- **Undo.** It puts back the blocks and switches the slot on again. Other changes to the template since then stay.
- **Alternatives.** Start and end dates and exceptions for each template would be a recurrence engine. The IDs of the blocks already are the list of exceptions.
- **Trade-off.** The template does not remember when a slot ended. Planning an old, empty day later leaves the slot out as well. Restoring one removed block brings back that block, not the slot, which is switched on again under Templates.

## FIX-02 · What counts as unfinished

- **Chosen.** Pending tasks and goals of earlier days, latest first, behind one line. Blocks of a routine are left out: a missed ride is not a debt, and after a holiday they would bury the bill that matters.
- **Never by itself.** Moving to today, skipping and removing are taps. Reports keep the day on which something was planned until a person changes it.
- **Trade-off.** Someone who wants to catch up on a missed block opens its day in Planner.

## FIX-02 · Today follows the clock unless someone is using it

- **Chosen.** The page compares its day with the day in India twice a minute, on focus and when the tab shows again. It moves only when it was still on the old current day and no form is open. Otherwise it waits, and Back to today is one tap.
- **Alternatives.** One timer for midnight does not fire on a sleeping phone. Always moving would change the day under someone who looks at last week or types.

## FIX-02 · Seven days of Planner

- **Problem.** ENG-07 bounded what the page holds. Planner still listed eight weeks and all that is ahead, and mounted a row for each.
- **Chosen.** The chosen day and six more. Earlier and later move by a week, and Later goes on to the next week that has something. Older weeks come through the `period` request of ENG-07. Search looks through all years as before.
- **Trade-off.** An entry far ahead is no longer in the first list. The date field, Later and search reach it.

## FIX-02 · A little more for all screens, nothing more at the start

- **Problem.** The built app was 28 bytes from its compressed limit before FIX-02.
- **First.** Planner now loads when it is opened, a helper for browsers without module preload is left out, and tiny chunks are merged. The first load became smaller than before in raw size.
- **Chosen.** The limits for everything together went from 532,000 to 536,000 bytes and from 181,000 to 184,500 compressed. The limits for the first load and for the largest screen did not change.
- **Measured.** Everything 528,338 to 533,143, compressed 180,972 to 183,261. First load 293,945 to 292,507, compressed 96,215 to 96,130.
- **Rejected.** Merging chunks up to 6,000 bytes saved more in total and pushed the first load over its limit. A newer language target saved about 50 bytes.

## Review of ENG-07 · A page of an export is a number of bytes

- **Problem.** The export read 200 rows at a time. With 200 notes of 1.5 MB, one page was 300 MB and Node ended at its limit of 128 MB of heap.
- **Chosen.** The cursor carries the size of each row. Rows over 50,000 characters are read one at a time when it is their turn.
- **Alternative.** Fewer rows a page would slow down every export for a case that is rare.
- **Evidence.** 294 MB were exported with a peak of 182 MB, the reading test included. A five-year export took about 780 instead of 720 ms.
- **Source.** `src/export.ts`, `tests/integration/export.test.ts`.

## Readiness · A form keeps the IDs of the rows it makes

- **Problem.** When the answer to a save was lost, saving the same form again made a second record. Totals of drinks, food and recalls became wrong.
- **Chosen.** `withIds` in `web/shared/newId.ts` runs the submit of `RecordForm` and the answer of a recall with the IDs of the try before. Capture keeps one ID until it is saved.
- **By kind.** A second try can find that a library item of the first one exists and no longer make it. Counting all IDs together would then give the routine the ID of that item.
- **Alternatives.** Request keys kept by the server, or comparing the content of rows. The first needs storage and cleaning up. The second would merge two equal drinks that were both drunk.
- **Failure mode.** Something that creates rows outside a form has to be safe in another way. Copying a week or filling in a template skips what is already there.
- **Source.** `tests/e2e/lostAnswer.test.ts`, `tests/unit/newId.test.ts`.

## Readiness · A late answer closes only its own form

- **Problem.** A save on a slow connection closed whatever form was open when its answer came, and what was typed there was lost.
- **Chosen.** The end of a save closes the form or drawer of its own entry, and never moves the focus out of a field.
- **Source.** `web/app/Workspace.tsx`, "a form opened while something else is saved keeps what is typed" in `tests/e2e/removal.test.ts`.

## Readiness · An export is bytes, not text

- **Problem.** Node counts how full an answer is in bytes and the export was written as text. With 64 kB of Hindi in fewer than 64,000 characters and a slow reader, the signal to go on never came (Node 24.24). After a minute the export ended early.
- **Chosen.** The export writes buffers. The size from which a row is read by itself is counted in bytes too, so two exports at once stay below the limit in any script.
- **Measured.** 20,000 short Hindi notes under the Compose limits: cut off after 61 s before, complete in 13 to 16 s after. The highest peak of two exports with eight starts beside them was 169 of 256 MB.
- **Lesson.** All earlier data was in Latin script, where a character is a byte.
- **Source.** `src/export.ts`, `tests/integration/export.test.ts`.

## Readiness · Two people at the same moment

- **Problem.** One statement of PostgreSQL sees the rows as they were when it began. When both left a household at once, each still saw the other. Two ticks that each cleaned up the old tap of the other waited for each other.
- **Chosen.** Leaving and joining change the household only at the revision they have read, and try again up to three times when someone saved in between. Cleaning up skips rows that are in use.
- **Alternatives.** A stricter isolation level for all writes needs retries everywhere. Locking the household first in every tick makes ticks wait for plans.
- **Lesson.** The in-memory database of the tests runs one statement at a time and cannot show this. `TEST_DATABASE_URL` runs the same tests on a real one, where three failed before and none after.
- **Source.** `src/household.ts`, `tests/integration/concurrency.test.ts`.

## Readiness · Refuse a wrong address at the start

- **Problem.** The server compares the `Origin` of each change with `ORIGIN` exactly. With a slash at the end it started, and nobody could sign in.
- **Chosen.** It stops with a message unless `ORIGIN` is written as a browser sends it.
- **Alternative.** Correcting it silently would hide that `.env` and the proxy disagree.
- **Source.** `src/config.ts`, `tests/integration/server.test.ts`.

## Case study · A dropped connection that ended the server

- **Symptom.** In the ENG-02 review, closing an idle database connection stopped the whole process.
- **Root cause.** `pg.Pool` emits `error` for idle connections. An event of that name without a listener throws in Node.
- **Fix.** One listener that logs. The pool replaces the connection on the next question.
- **Regression test.** A socket server that speaks just enough of the PostgreSQL protocol, then hangs up. No Docker or real database is needed.
- **Second finding.** The first version of the log took its source line from the raw stack, which begins with the message. The review showed that a crafted message could reach the log. The message is now cut off first.
- **Source.** `src/database.ts`, `src/log.ts`, `tests/integration/server.test.ts`.

## Private launch follow-up · household joins and request deadlines

- Locking both households by ID makes reciprocal joins wait in a consistent order. Validate eligibility before writes and compare both revisions after waiting. Retrying a refusal cannot repair an unintended revision increment. The old SQL reproduced both the revision change and PostgreSQL deadlock in synthetic tests.
- Allow 30 seconds of active browser time for JSON and 90 seconds for uploads up to 5 MB. These are client deadlines, independent of database transaction limits. A timeout releases the editor without automatically replaying a potentially committed operation. File downloads keep their own limits.
- The same form can reuse its row IDs after a lost response. This does not provide exactly-once delivery across reloads, recreated forms or uploads. An interrupted 200 upload response cannot be used as a media record.

## Private launch · Only phones with a certificate reach the login page

- **Problem.** An existing tunnel address showed the login page to anyone. The earlier direction was remote access without a gate.
- **Constraints.** Only the household's iPhones may connect, also away from home, and without an extra app.
- **Alternatives.** A VPN app such as Tailscale was refused by the owner, who wants no extra app. A public login page was refused, since anyone could attack it. An email code before the login was not chosen: its page is public too.
- **Chosen.** Cloudflare blocks every request to the address without a valid household certificate, one for each phone. Usernames, passwords and invitations stay behind it. No email step and no limit of two accounts.
- **Evidence.** On 27 December 2026, from the PC: no certificate, a made-up one and a revoked one were refused, a valid one was admitted. The owner reports that one iPhone works in Safari and from the Home Screen icon. The next day, a restart and mobile data are not confirmed.
- **Trade-off.** Cloudflare decrypts the traffic. Each device needs its own certificate, and a lost phone needs a revocation.
- **Source.** [The certificate gate](PRIVATE_LAUNCH.md#the-certificate-gate). The rule lives in Cloudflare, not in this repository.

## Daily use fixes · What the owner decided

- **Rehab.** Progress shows sessions done out of sessions due. A session is done when every exercise is. A skipped one is due and not done, and reads "skipped", not "missing". Today's open session is not due yet. One done, two skipped and one to come is 33%. Leaving skipped ones out was the alternative, and would hide them. Health counts exercises, under a name of its own.
- **Minimum day.** Complete when every block of the day is done or skipped, also when all are skipped. Counting only Study and Revision was the alternative. Other days keep their rule.

## Daily use fixes · A version for the database

- **Problem.** Every start ran every schema statement, outside a transaction, and an old app could not know that the database was newer.
- **Chosen.** Ordered steps and a table with the version. Missing steps land together in one transaction, and a lock lets one server do it. A database from before gets version 1 with all its rows. A database that is newer than the app is refused, and nothing changes.
- **Evidence.** On 28 December 2026, with made-up data on PostgreSQL 17 in Docker: image f59b72c, then the new one twice, then f59b72c again. Sign-in worked after each. A version that is too high stopped the start.
- **Trade-off.** Going back past a later step needs the backup made before it.
- **Source.** `src/schema.ts`, `tests/integration/schema.test.ts`.

## Daily use fixes · Ask before typed work is lost

- **Chosen.** One list of open forms that know whether they were changed. Whatever closes a form or leaves an area asks it first. Unchanged forms close at once.
- **Alternative.** Keeping drafts on the device. It would leave private text there after signing out.
- **Expired session.** Signing in happens over the page, so the form stays. When someone else signs in, everything of the first person goes before the page loads again.
- **Size.** The first load may be 98,000 bytes compressed, 1.6% more than before, and everything 560,000. The question, the queue of ticks and the refresh have to be there from the start. The sign-in page moved out of the first load to make room.
- **Review.** Its findings sat where the parts meet, such as a question inside a hidden form. Two small ones stay open (R15, R16). `tests/e2e/reviewFixes.test.ts`.

## Phone use · One way to today, and one place for messages

- **Chosen.** `onToday` and `AddToday` are the only way to put an entry on today, from Capture, any list, the details or the form. Undo restores its day, area and kind. An entry of the Inbox gets the area Planner, as it is sorted now. Keeping it in the Inbox was the alternative, and would list it twice.
- **Messages.** Saving, Saved, errors and Undo have fixed room in the header. Floating over the page always covered something. On a computer they stand on a second line, under shorter tabs, as the names of the screens leave too little room for an error.
- **Size.** The first load may be 299,000 bytes and 98,500 compressed, 0.7% and 0.5% more. Capture and the lists of Today need the action from the start. The styles of the sign-in page and the entry form moved out to make room.
- **Evidence.** `tests/e2e/phoneUse.test.ts`, at seven widths.

## 05A · Content is a record with sessions and posts

- **Chosen.** Three kinds of records: `content`, `session` and `post`. Ownership, conflicts, history, export and backup are those of every record. Stage, completed sessions and published posts are three separate facts, and none changes another. A post keeps its planned day when it is published, and a day that passes changes nothing.
- **No migration.** Records need no new table or column, so the database stays at version 1. An older image starts on it and leaves the new kinds out.
- **Loading (FIX-05 L3).** Startup reads only ideas with sessions or posts in the account window, including future plans, plus explicitly kept records. An older agenda range fetches each matching idea and all siblings so Show everything works. Opening Create requests its own paged library like Career. Search, overdue work, archive and filters still cover the full library. The browser holds the full result on that screen and briefly caches it after leaving. Reload old tabs after upgrading because older clients do not request this view.
- **Growth.** Three 1,980-character scripts a week with one shoot and post each, every fifth idea archived. Raw JSON of the Create records alone measured 397,890 bytes for one year (468 rows) and 1,194,988 for three (1,404 rows). With no future work, both eight-week starts carried 72 rows and 61,113 bytes. This bounds historical startup growth, not the number of future plans, siblings per item or the memory required when opening Create. See tests/fixtures/years.ts and tests/integration/history.test.ts.
- **Today.** Open sessions and posts are rows like interviews: they open the item and are completed there. Copying them into entries was the alternative, and would keep every day twice.
- **Size.** What loads first may be 301,000 bytes and 99,000 compressed, 0.7% and 0.5% more, for those rows. Everything may be 575,000 and 198,000, for one more screen, which loads when it is opened.
- **Left as it was.** Moving a session does not keep its earlier day. Plan week and Progress do not count sessions.
- **Evidence.** `tests/e2e/create.test.ts`, `tests/unit/create.test.ts`, `tests/integration/isolation.test.ts`.

## 04D · Meals by an ID, on the four types from before

- **Chosen.** Each meal of the day has an ID. Its name, order and whether it is hidden are a shared row of the household (`slot`), and the times are a private record of each person (`mealTimes`). The six are defaults in code, so nothing is written until someone changes one. An old Snack is the mid-day snack.
- **Old records and an older app.** A record keeps one of the four types from before and gets the ID only when the type does not tell the meal. No row is rewritten, and an older image shows the new meals under the nearest old type.
- **After leaving.** Names of own meals belong to the household. A log of such a meal then shows under "Other meal".
- **Size.** Everything may be 645,000 bytes and 223,000 compressed, 12% more, for the screens of Meals. What loads first stays at its limit, as Today works out its meals in the part that loads later.
- **Evidence.** `tests/unit/meals.test.ts`, `tests/integration/meals.test.ts`, `tests/e2e/household.test.ts`.

## 04D · One screen and one form to plan a meal

- **Chosen.** Meals stands under More and holds the week and the groceries. Health, Food keeps the day with its logs and links there. Both open the same form (`DishForm`). "Just me" saves an ordinary private meal, which no route shows to the partner.
- **Only a name.** A dish may have no ingredients. It adds nothing to the groceries, and a total that contains it says that a value is missing (`totalOf`).
- **Amounts.** Each person's portions come from the last time a dish of that name was planned, so nothing new is stored.
- **Log food.** One tap writes a private log. Its ID comes from the meal and its day, so a second tap or a lost answer never logs twice.
- **Past days.** The server refuses to change or move a shared meal of a day that is over, by its own date in India. A new row in the past is accepted by the server and not offered by the app. Private meals and logs stay editable.
- **Older app.** It shows a dish without ingredients but refuses to save a change to it.
- **Evidence.** `tests/e2e/meals.test.ts`, `tests/integration/meals.test.ts`.

## 04D · A repeat is one row, and its days are worked out

- **Chosen.** A shared `repeat` or a private `mealRepeat` holds the dish, the rule, the first day and the last day. The app works out the days that a screen shows, so a repeat without an end never fills the database. After three years a daily repeat is still one row, plus one for each day that was changed or left out.
- **One day.** Such a day has the ID of the repeat and the date. A dish with that ID stands in for it, and an archived one leaves it out. The groceries, the logs and "Ate it" use the same ID.
- **The rest.** A change from a day on ends the old repeat the day before and starts another. The server lets only the end of a repeat change once it has begun, so past days stay as they were.
- **A number of times** is saved as the day of the last one. A month that is too short uses its last day.
- **Copying a week** leaves repeats out, since they go on by themselves. A template keeps them as single dishes.
- **Older app.** It ignores repeats. Days that were changed show as ordinary dishes.
- **Rejected.** A row for each day ahead. It needs a job that adds more, and changing the rest would rewrite many rows.
- **Evidence.** `tests/unit/repeats.test.ts`, `tests/integration/meals.test.ts`, `tests/e2e/meals.test.ts`.

## 04D · Vegetarian days are chosen from a day on

- **Chosen.** A shared `vegDays` row for each person, with the account number as its ID. Each choice counts from a day on, so a day that is over keeps the choice it had. The server lets a person change only their own, and only from today on.
- **Marker.** `veg` is yes or no on a recipe, a dish, a repeat and a private meal. Without it the dish is unknown, which never counts as vegetarian. The free text "Dietary preferences" is not read.
- **Whose day.** A shared meal follows the days of everyone in the household. A "Just me" meal follows only one's own.
- **What it does.** Only marked dishes are offered. Another one can be typed, with a warning. A repeat that is not marked skips the day and the week says so. A copied week or a template leaves such dishes out and counts them.
- **Known limit.** When someone joins or leaves, the days of that person start or stop counting for past repeats too. Logs are copies and never change.
- **Evidence.** `tests/unit/vegDays.test.ts`, `tests/integration/meals.test.ts`, `tests/e2e/meals.test.ts`.

## 04D · The partner link carries the code behind the

- **Chosen.** `/#join=` and the code that existed before, which works once and for a day. A browser never sends what stands behind the #, so it is in no server log, proxy log or referrer. It stays in the address through signing in and reloading, and leaves it once it was used or put aside.
- **Nothing by itself.** Opening the link only asks. Joining needs an own account, the certificate gate as for every page, and a tap.
- **Rejected.** A link that signs in or creates an account. It would let anyone who sees the message in.
- **Evidence.** `tests/e2e/partnerLink.test.ts`.

## 04D · Food photos are private rows in a table of their own

- **Chosen.** Table `photos` with the owner, both sizes and nothing that refers to it. The phone draws each photo again as a JPEG of at most 1600 and 320 pixels, about 500 KB together at most in the usual case. The server walks through the JPEG, keeps only the parts that draw it, checks the size and refuses the rest. So the place, the time and the device never reach the database, whichever program sent it.
- **Private.** Every read asks for the owner by the session. A partner, a stranger and a missing photo get the same 404. The answer is never cached. The partner's data holds no photo ID, as logs are not shared.
- **Deleting.** The statement that saves a log without its photo also deletes the photo. An archived log has none. Backups keep it until they rotate out. A photo whose log was never saved goes with the next upload after a day.
- **Lost photos.** Nothing checks that the photo of a log exists. After restoring the nightly dump alone, logs open and save, and show an image icon in its place.
- **No new schema version.** A version would keep the previous app from starting, so the table and its index are added on every start when they are missing. The previous app ignores them. It refuses to save a log with a photo again, and shows it as an ordinary log.
- **Limits.** 1 MB for a photo, 2 GB for a person, two uploads at a time, 30 photos on a page. At 6 photos a day a person adds about 0.7 GB a year.
- **Not tested.** An iPhone, its HEIC files and its camera. Safari has to open the picture itself. When it cannot, the form says so.
- **Evidence.** `tests/unit/photos.test.ts`, `tests/integration/photos.test.ts`, `tests/integration/isolation.test.ts`, `tests/e2e/photos.test.ts`.

## 04D · Photo backups are encrypted for a key that the NAS does not have

- **Chosen.** The nightly dump leaves out the rows of `photos`. The same script streams them through `pg_dump`, `split` and `openssl cms` into parts of 256 MB, locked with AES-256-GCM for the certificate of the owner. Nothing is written before it is encrypted. TrueNAS has all three programs, so nothing is installed.
- **Why parts.** Opening a part needs as much memory as the part is large. The name counts them, so a missing one shows.
- **Without a certificate** the photos are skipped with a loud warning and code 75. The normal backup comes first and never depends on it. A file with a private key in it is refused.
- **Two sets**, since photos do not shrink. After about 21 months the folder passes its 5 GB limit and warns.
- **Order.** The new script has to be on the NAS before the app that stores photos. The script from before would put them into the normal dump.
- **Measured.** 1,000 pictures of 300 KB took 57 s with the limits of `compose.yaml`, 14% more than the pictures. No restart and no memory kill. Restored next to the normal dump, all rows were equal.
- **Rejected.** A password on the NAS, which would lie beside the backups. Files on a share, which can drift apart from their logs.
- **Evidence.** `tests/unit/backup.test.ts`, with a key made for the test, and the drill in docs/PRIVATE_LAUNCH.md, D5.

## 04D · A meal is the dishes of one day and slot

- **Rows.** Each dish is a row of its own, as before. The dishes with the same day and meal show as one meal. No field was added, the app from before shows the same rows, and each dish is remembered, repeated, swapped and removed by itself.
- **One tap.** "Log food" on a meal writes one log for each of its dishes. A dish that was logged by itself is not logged again. A tap while something else saves waits for its turn (`quickSave.ts`), so no button is locked by another one.
- **One photo.** It belongs to the first log of the meal, and shows at the meal.
- **Vegetarian days.** A repeat skips only the dishes that are not marked. The rest of that meal stays.
- **Starting to repeat.** Editing a single meal can turn on a repeat from its day on. The repeat then takes its place. A meal that was logged already stays, and the repeat leaves that day out, so the log keeps its meal.
- **Rejected.** A list of dishes inside one row. The app from before would refuse to save it, and each dish would need its own portions, marker and memory in there again.

## 04D · Only the tapped button changes while something saves

`web/shared/saving.ts` marks the page while a save runs, and the disabled look counts only without that mark. A button that was off before the save (`data-off`) stays grey, and the one that started it (`aria-busy`) shows its progress. Hover styles stand in `@media (hover: hover)`, which `tests/unit/hover.test.ts` checks. `watchLooks` in `tests/helpers/app.ts` compares all other buttons at each save of every browser test. Rejected: changing some seventy `disabled={busy}` one by one, which the next button would forget.

## 04D · What to buy is worked out from the plan

- **When.** `usualWhen` tells it from the name: meat and fish on the morning, eggs on the Sunday before. What a person chooses instead is kept per ingredient name, in one shared row (`buy`) and in one private record (`buying`) for "Just me" meals, so a private ingredient is never told to the partner.
- **No copies.** `toBuy` reads the plan each time. A meal that is moved, removed or skipped leaves nothing behind.
- **Ticks.** They are those of the grocery line. A tick for Tuesday holds what is needed up to Tuesday, so Friday's chicken opens the line again. What was bought for private meals is in the private record.
- **Going back.** The app from before does not read the two new kinds. They stay in the database and are used again later.

## 04D · The vegetarian mark has three shapes

A green circle, a red triangle and a hollow grey circle, each with a spoken label. A clear name such as chicken or egg fills in "No" in the form, which the person can change. Nothing is ever filled in as vegetarian. Logs of food that was not planned have no mark.

## GYM-2, REHAB-1 · A workout is a plan that needs no routine

- **Chosen.** The dated plan of a block may have no parent and no steps yet, and holds its type (`category`). Steps gain an optional `target` with sets, reps, hold, rest and load. Entry and plan go through the existing `save` request in one statement, so neither lands alone. No table, index or migration changed, and rows from before stay valid.
- **Ownership.** `web/features/agenda/workout.ts` holds the rules, `WorkoutFields.tsx` the fields. `BlockEditor.tsx` puts them in the editor of Planner, `WorkoutForm.tsx` in the block details.
- **Logs.** A plan is edited in place under its ID. A logged step is written back unchanged, also when another device logged it meanwhile, and a key that ever had a log is not given to another exercise.
- **Rejected.** A hidden routine for each session, which would fill the list of routines. A new plan for each edit, which would lose the progress shown.
- **Cost.** Everything compressed grew to 226 KB, so its limit went from 223 to 227 KB. What loads first stays within its limit.
- **Going back.** The app from before shows these plans. It refuses to save a plan that has a target, a type, no parent or no steps, so changing one there fails without losing it. A page left open over the update keeps working, but shows no targets until it is reloaded.
- **Demonstrations.** A step without the `demo` field was left without one on purpose, a blank one had no match when saved. So workouts from before can show an exact match without a rewrite. A choice in the form fills in the library only where it has no answer.
- **Evidence.** `tests/unit/workout.test.ts`, `tests/e2e/workout.test.ts`, and `workoutDemos.test.ts` in both folders.

## LEARN-01 · A study session is an agenda entry

- **Requirement.** One session in Learn, Today and Planner, without a second block, reminder or credit. Plans that can be archived and restored without losing history.
- **Chosen.** The entry and the `study` link that existed already. The link got an optional `material`. A new record kind `studyPlan` lists entry IDs in order, and `away` names what archiving took out. No table and no migration. Entries, links and plan are saved in one write.
- **Rejected.** A session record of its own as in Create, which would need a mirror row in Today and its own completion. A plan ID on each session, which cannot hold an order.
- **Reads.** The calendar asks for its 7 to 42 days. One plan asks for its own sessions, at most 200, through the `studyPlan` view. The account itself carries only the plan rows.
- **Cost.** Everything grew to 655 KB, 233 KB compressed, and what loads first by 0.3 KB compressed. The limits in `scripts/bundle.ts` went up with it.
- **Going back.** The app from before ignores study plans and shows their sessions as usual blocks. It refuses to change a link that has `material`.
- **Evidence.** `tests/unit/sessions.test.ts`, `tests/e2e/studyPlans.test.ts`, the `studyPlan` view in `tests/integration/history.test.ts` and `isolation.test.ts`.

## 04C through 07 • load screens on demand

Body comparisons, Life, import tools and integration controls are loaded on demand. The combined build measured 697 KB (250.1 KB gzip), up from 659 KB (234.9 KB gzip). Set the total ceiling to 705 KB and 253 KB gzip. Preserve the first load limits of 302.5 KB and 99.7 KB gzip and the 45 KB per-screen limit. Introduce no new client dependency. If a future change expands startup, split code before changing that limit.

## FIX-06 · Week navigation and permanent deletion

Recovery and Planner load a shared week control on demand. Health puts Recovery beside Overview on phones. The removal screen loads its warning and actions on demand. The combined build measured 705,641 bytes (253,743 gzip). Allow 706,000 and 254,000 respectively for these additions. Keep first-load, individual screen and NAS memory limits unchanged.

The Recovery readings layout brings everything to 707,208 bytes (254,133 gzip). Allow 708,000 and 255,000. It loads only when Recovery is opened, and the first load is unchanged. Lining up the other Health tabs brings everything to about 708,600 bytes. Allow 710,000.

A signed-in purge needs the current account revision and a still-removed entry. A single SQL statement gates all dependent writes on both conditions. A concurrent restore or stale request returns 409 without deleting anything. Discard block plans including archived versions and their step logs, targets, study and interview links, related move and week proposals, and the local calendar mapping. Detach study plan references, rides and symptoms. Keep source routines, topics, interviews and independent observations. External calendar events and existing backups remain. A template may generate a new occurrence later. Existing tabs can still restore until a purge changes the revision. Reload to see the new action. The demo uses the same routes.

## Access mobile UI, shared household activities, ScreenBoundary and fluid UI

Plain-word plan review cards, Connected apps, collapsible manual access key card, shared household `event` syncing, `ScreenBoundary` (stale chunk reload recovery), and the GPU-only fluid UI pass (saving bar, `<Skeleton />` shimmer, view/drawer transitions, `:active` tap feel, `content-visibility: auto`, `prefers-reduced-motion`) brought the build to 720,067 bytes (257,824 gzip) and first load to 305,709 bytes (100,745 gzip). No new client dependencies. Raised ceilings in `scripts/bundle.ts` to 725,000 / 260,000 gzip and first load to 308,000 / 102,000 gzip; largest-screen limit stays 45,000.

## Audit backlog fixes (F16, F17, F19, F21 to F23, F25, F29 to F34, AQ-15, AQ-21, AQ-22)

Implementing all 16 deferred audit items in lazy-loaded screens brought total build size to 736,214 bytes (265,731 gzip), while first load stayed at 307,517 bytes (101,391 gzip) and largest screen dropped to 36,080 bytes. Raised total ceilings in `scripts/bundle.ts` to 740,000 / 268,000 gzip; first-load and largest-screen limits remain unchanged. No new client dependencies.

## Daily UX enhancements batch 2 bundle limits (30 December 2026)

Adding copyable grocery lists, Today quick meal log and hydration counter, Progress consistency and weekly digest copy, and the offline indicator brought uncompressed totals to 740,973 bytes (267,452 gzip) and first load to 308,113 bytes (101,571 gzip). Raised uncompressed ceilings in `scripts/bundle.ts` to 744,000 / 309,000 while keeping both compressed limits and the largest-screen limit unchanged. No new client dependencies.

## Daily UX enhancements batch 3 bundle limits (30 December 2026)

Adding the pantry banner, grocery frequency summary, Capture prefix chips, Sunday review prompt, Push unfinished to tomorrow, and Today Supplements & meds tracker brought compressed total to 268,413 bytes (uncompressed 743,775 / 744,000; first load 308,752 / 309,000; first load gzip 101,802 / 102,000; largest screen 36,085 / 45,000). Raised `Everything, compressed` in `scripts/bundle.ts` to 269,000. No new client dependencies.

## Daily UX enhancements batch 4 bundle limits (30 December 2026)

Adding the water target bar, supplement dose & unit editor, Copy yesterday button, in-app CSV export, and pinned Don't forget note brought total size to 746,820 bytes (269,511 gzip) and first load to 309,187 bytes (101,983 gzip). Raised `scripts/bundle.ts` ceilings to 748,000 / 270,500 / 310,000 while keeping first-load gzip (102,000) and largest screen (45,000) unchanged. No new client dependencies.

Polishing the Today Water, Supplements & meds, and Quick log layout (`todayMeals.css` + `TodayMeals.tsx`) brought uncompressed total to 748,353 bytes (269,870 gzip). Raised `Everything` to 750,000; all compressed limits unchanged.

Adding water undo and converting Supplements & meds into a collapsible daily checklist (`TodayMeals.tsx` + `todayMeals.css`) brought uncompressed total to 750,023 bytes (270,346 gzip). Raised `Everything` to 752,000; all compressed limits unchanged.

Adding custom inline SVG dose-form icons (`tablet`, `capsule`, `sachet`, `syrup`/`ml`, `drop`/`IU`, `scoop`) and the `Supplement` / `Medicine` type selector brought total size to 752,362 bytes (271,035 gzip) and first-load gzip to 102,023 bytes. Raised `scripts/bundle.ts` limits to 755,000 / 272,000 / 102,500. No new client dependencies.

Splitting Today into Agenda (deduplicating `Next up`, collapsing 2+ done rows when 4+ total, muted completed checks), a dedicated Daily card (Water droplet/litres/`+100 ml`/`+200 ml` with transient `Undo`, collapsible Supplements & meds when all done with row-level `+ Add`), and a meals-only Meals section with quiet `Recent:` quick log brought total size to 755,855 bytes (272,014 gzip) and first load to 310,469 bytes (102,321 gzip). Raised `scripts/bundle.ts` ceilings to 757,000 / 273,000 / 312,000 while keeping first-load gzip (102,500) and largest screen (45,000) unchanged. No new client dependencies.

Refining Shell (`Inbox` count pill hidden at 0, crisp SVG `More` chevron, borderless `+ Capture`), Planner (collapsed `Templates`, inline missing-blocks hint card, collapsed `Unfinished`/`Unscheduled`), and Progress Cycling (live read-only `garminCycling` query merged without double-counting manual `ride` records, plus `1M`/`3M`/`6M`/`12M` ranges) brought total size to 758,168 bytes (272,525 gzip) and first load to 311,061 bytes (102,425 gzip). Raised `Everything` in `scripts/bundle.ts` to 760,000; all other limits unchanged. No new client dependencies.

Polishing Planner template card, deduplicating Agenda routine titles, adding clickable data points and `Last recorded` fallback in Progress, fixing the `Body`/Search tab overlap, and surfacing Garmin rides and gym sessions automatically inside Health (`garminCycling` optional `sport` filter, keeping Deeksha exercises as source of truth) brought total size to 760,453 bytes (273,313 gzip) and first load to 311,166 bytes (102,475 gzip). Raised `Everything` ceilings in `scripts/bundle.ts` to 762,000 / 274,000; first-load and largest-screen limits unchanged. No new client dependencies.

Polishing the Today pinned note (borderless line with inline pin icon), Health Recovery (3-column hero row, `Today` jump button, disclaimer moved to bottom), and Meals Week (`Copy week` / `Copy yesterday` inline links) brought total size to 761,870 bytes (273,655 gzip) and first load to 311,791 bytes (102,587 gzip). Raised `Loaded first, compressed` in `scripts/bundle.ts` to 103,000; all other limits unchanged. No new client dependencies.

Adding `:focus-visible` outline and `44px` touch target on `.pinNote`, plus responsive `18px`/`22px` font sizing on `dl.recoveryHero dd`, brought total size to 762,014 bytes (273,670 gzip). Raised `Everything` in `scripts/bundle.ts` to 763,000; all compressed limits unchanged. No new client dependencies.

Removing `Search YouTube` from the workout editor form (keeping it styled in Ember inside active workout `BlockPlan` only) and adding the copy-pasteable `Copy summary` button for logged workouts brought total size to 762,929 bytes (274,102 gzip). Raised `Everything, compressed` in `scripts/bundle.ts` to 275,000; first-load and largest-screen limits unchanged. No new client dependencies.

Adding inline `↑`/`↓` reorder inside `BlockPlan`, making the animated demo card itself open YouTube search (removing the `Search YouTube` text link), and extending `moves.ts` aliases for all 24 requested exercises brought total size to 764,140 bytes (274,435 gzip). Raised `Everything` in `scripts/bundle.ts` to 766,000; all compressed limits unchanged. No new client dependencies.

Replacing the inline `↑`/`↓` buttons in `BlockPlan` with a touch+mouse Pointer Events drag-and-drop handle (6-dot grip icon + `ArrowUp`/`ArrowDown` keyboard reorder) brought total size to 765,736 bytes (275,062 gzip). Raised `Everything, compressed` in `scripts/bundle.ts` to 276,000; first-load and largest-screen limits unchanged. No new client dependencies.

Rebuilding `BlockPlan` drag-and-drop with GPU `translate3d` row displacement and snapshotted midpoints brought total size to 766,375 bytes (275,349 gzip). Raised `Everything` in `scripts/bundle.ts` to 768,000; all compressed limits unchanged. No new client dependencies.

Switching `BlockPlan` drag-and-drop to zero-rerender direct DOM transforms via `requestAnimationFrame` and adding 6 dedicated procedural exercise animations (`hipAdduction`, `pecDeckFly`, `reversePecDeck`, `cableLateralRaise`, `wristCurl`, `reverseWristCurl`) brought total size to 768,525 bytes (275,865 gzip). Raised `Everything` in `scripts/bundle.ts` to 770,000; all compressed limits unchanged. No new client dependencies.

Reusing the shared `useRowDrag` hook and `GripIcon` handle across `WorkoutFields` and `RoutineForm` (replacing `Up`/`Down` buttons with drag-and-drop plus `ArrowUp`/`ArrowDown` keyboard reorder) brought total size to 769,084 bytes (276,134 gzip) and first load to 311,855 bytes (102,584 gzip). Raised `Everything, compressed` in `scripts/bundle.ts` to 277,000; all other limits unchanged. No new client dependencies.

Fixing light mode (`body` inheriting `--paper`/`--ink` instead of `index.html`'s hardcoded dark background), iOS Safari zoom on `.pinNote input` (`16px`), `.next > div:not(.summary)` alignment when no entry is upcoming, and redesigning Today's day controls (`< Today >` pill + compact day-type select) brought total size to 771,182 bytes (276,642 gzip) and first load to 313,495 bytes (102,888 gzip). Raised `Everything` to 772,000 and `Loaded first` to 314,000 in `scripts/bundle.ts`; all compressed limits unchanged. No new client dependencies.

## REHAB-2 rehab movements, body areas and shorter blocks (1 January 2027)

**Movements.** 34 more Rehab movements stay poses in `moves.ts`, so there are no image files and no dependency. The engine gained four optional fields. `hand` bends the near wrist. `nose` shows where the face points, added because a chin tuck on a round head without a face cannot be seen. `round` is a ball or roller. `loop` is a band between two moving parts of the body, sampled at the same nine moments as `bandFrames`. Movements from before have the same fingerprints (`tests/fixtures/movements.ts`) and the same markup. Alternative: pictures or videos, refused for size, privacy and the owner's rule. `bandedExternalRotation` and `armsUpCurl` came later as versions of their own, so that `externalRotation` and `curlUp` keep their look for every exercise that uses them.

**Body areas.** An optional field of the library exercise, copied into the plan step, as `category` is. Records without it stay valid, so there is no migration. Cost: a server from before this release refuses a library item or plan that has an area. After going back to an older release, saving such a record fails until the newer one runs again. This was read from the checks, not rehearsed.

**Shorter blocks.** The choice filters the steps when the plan is made and is not saved itself. Copying a week makes the plan from the routine again, with every area, as it does for other changes made for one day.

**Estimate.** An exercise with only minutes counts those minutes, because it has no sets to multiply. One area and "Other" are not a choice, so they show no chips.

**Bundle.** Everything went from 771,925 to 783,713 bytes (276,768 to 280,772 compressed) and what loads first from 313,495 to 314,541 (102,908 to 103,370 compressed), because of the poses, the engine fields, the names in the shared contract and the area chips. Raised the limits in `scripts/bundle.ts` to 784,000 / 281,000 / 315,000 / 103,500. The largest screen is 40,176 of 45,000, unchanged limit.

## GLASS-1 · See-through cards over a picture

- **Problem.** The owner found the near-black screens poor beside a training dashboard with glass cards over a sunset: no depth, no colour, hardly a chart.
- **Constraints.** Two people on a NAS, no new dependency, no request to another site, readable text in both themes, phones included.
- **Picture.** A stock photo needs a licence and a credit. `scripts/scene.py` draws both scenes with numpy, which the app never needs. They are WebP files of about 40 kB, and a page loads only the one of its theme. The server now serves `.webp` from the built assets.
- **Blur.** Only the outermost card has `backdrop-filter`, since each one costs a phone work. The header blurs in a `::before`, because a filter on an element holds its fixed children inside it.
- **Same figures.** The cards of Today call `report()` with the same range and the same Garmin days as Progress, so the two screens cannot disagree. This is one more read of cached Garmin rides when Today opens.
- **Picture of the day.** The day line draws its names with CSS, because the agenda has them as text. A screen reader gets one sentence instead of everything twice.
- **Cost.** Everything went from 783,713 to 796,529 bytes (280,772 to 285,718 compressed), and what loads first from 314,541 to 321,973 (103,370 to 105,423 compressed). The limits in `scripts/bundle.ts` rose to match.
- **Fallback.** `prefers-reduced-transparency` and browsers without blur get solid cards.
- **Source.** `web/ui/theme/glass.css`, `web/ui/theme/tokens.css`, `web/features/agenda/dayLine.ts`, `web/features/progress/Glance.tsx`, `tests/e2e/glass.test.ts`, `tests/unit/dayLine.test.ts`.

## GLASS-2 · A scene for each screen

- **Problem.** One sunset everywhere is dull. The owner asked for several: mountains, beach, cliff, sand, roads and cycling.
- **Pictures.** `scripts/scene.py` draws eight places, each dark and light, 16 files of 16 to 50 kB. A page loads only the one it shows.
- **Switching.** `web/ui/theme/scene.ts` loads a picture before it shows it, and keeps the earlier one if that fails. So changing the screen never shows a bare page.
- **The choice** is in More and on the device, like the theme. It is not a record, so the server and the keys did not change.
- **Cost.** Everything went from 796,529 to 798,854 bytes, and what loads first from 321,973 to 324,298 (105,423 to 106,225 compressed). The limits for what loads first rose to match.
- **Source.** `web/ui/theme/scene.ts`, `scripts/scene.py`, `tests/e2e/glass.test.ts`.

## CALM-1 and CALM-2 · Less at a time

- **Problem.** The owner found the block, its form, Planner, More and Access crowded, and on an iPhone the bar at the bottom stood in the middle of the page.
- **The bar.** It was `position: fixed`. Safari can leave such a bar where it was while the keyboard was open. Now the page does not scroll at all on a phone, `main` does, and `settleAfterKeyboard()` puts the page back. This was tested in Chromium at phone size, not on an iPhone.
- **Folds are native `details`.** The fields in them stay in the form, so drafts, unsaved-change questions and browser checks work as before.
- **Dark mode.** The pictures were redrawn as a clear blue evening without brown, and cards became navy and more see-through. Records, requests and keys did not change.
- **Meals** shows one open day on a phone. The others say how many meals they have, and a meal can be added to each without opening it.
- **Source.** `web/ui/calm.css`, `web/ui/motion/scroll.ts`, `web/ui/MoreActions.tsx`, `web/ui/FilterFold.tsx`, `web/ui/Short.tsx`, `web/app/Access.tsx`, `tests/e2e/calm.test.ts`.

## MOTION-1 · Graphs and movement without a new framework

- **Problem.** The owner wants the app as fluid as it can be, with another stack if needed.
- **Choice.** Stay on React and use what the browser has: view transitions between screens, the Web Animations API for the mark of a tab and for sheets, CSS for entrances. These run off the main thread. An animation library would add 30 to 60 kB and do the same work in JavaScript, and a rewrite would risk every feature for no gain that was measured.
- **Graphs** are plain SVG with a monotone curve of 40 lines, so a line never shows a value that was not logged. Heights move by `useGlide` when the range or the measure changes.
- **Screens load ahead.** 1.5 seconds after the first one stands, the others are fetched, so that they open at once.
- **Insights** compare whole weeks only. A pace is the change over the last four whole weeks, shown only when it leads to the goal within two years. It is arithmetic, not a forecast.
- **Cost of CALM-1, CALM-2 and MOTION-1.** Everything went from 798,854 to 830,125 bytes (296,668 compressed), and what loads first from 324,298 to 338,924 (106,225 to 110,044 compressed). Limits in `scripts/bundle.ts` rose to 836,000 / 299,000 / 341,000 / 110,800.
- **Source.** `web/ui/motion/motion.ts`, `web/ui/motion/motion.css`, `web/ui/motion/curve.ts`, `web/ui/motion/useGlide.ts`, `web/features/progress/Trend.tsx`, `web/features/progress/figureInsights.ts`, `tests/unit/curve.test.ts`, `tests/unit/progress/insights.test.ts`.

## CALM-3 and THEME-1 · One figure a line, black as the dark theme

- **Black is the dark theme.** The owner uses dark mode only, disliked two blue versions and chose Black from three mock-ups (Black, Sunset, Daylight). It has no picture and no blur, which also costs a phone least.
- **Themes are chosen, not mixed.** Four whole themes were checked for contrast. A free choice of colours could not be. Evening keeps the version before, Sunset is the second mock-up with a darker sky. Daylight was left out.
- **A block and its log are one training.** The summary told "4 blocks done · 3 sessions logged". It now shows what was logged and mentions only finished blocks beyond that.
- **Cost of THEME-1.** What loads first went from 339,657 to about 344,000 bytes. Limits in `scripts/bundle.ts` rose to 839,000 for everything, 345,500 for what loads first and 112,000 compressed.

## NOTE-1 · A note from an assistant, apart from the records

- **Problem.** The owner wants ChatGPT to read their progress each day and leave a summary, for few credits.
- **Deeksha counts, the assistant writes.** `get_daily_digest` answers in less than 1.5 kB with every figure worked out: today, this week so far and the same weekdays of last week. Null means not logged. It holds no titles and no notes. A wrong sum of a model can so not reach the page as a figure of Deeksha.
- **A table of its own.** `daily_notes` has one row for a person and a day. No figure, goal or plan reads it, and the revision of the account does not change, so an open page never gets a conflict from it. It is plain text, and the name of the app stands below it.
- **Its own permission.** An app that signed in with OAuth has `planning`. The owner can add `note` to that grant in Access. Tokens stay valid, so nobody has to connect again. Any other permission beside these two still shuts an app out.
- **Not in the archive.** The private export has records and Garmin readings, not these notes. A database backup has them.
- **Open.** Nobody has tried whether a scheduled task of ChatGPT can call a private connection and write without a question.
- **Cost.** Everything went from 837,288 to about 839,500 bytes. Limits in `scripts/bundle.ts` rose to 841,500 and 300,000 compressed.
- **Source.** `src/planning/dailyNote.ts`, `web/features/progress/DailyNoteCard.tsx`, `tests/integration/dailyNote.test.ts`, `tests/e2e/dailyNote.test.ts`.

## REHAB-3 · Exercises read at a glance

- **Problem.** On the owner's phone a button was narrower than its name, wrist work for flexors and extensors had one drawing, and "1 × 3 reps, hold 10 s · 1 kg · each side · 1 kg dumbbell" had to be read as a sentence.
- **Close up by name.** On a whole figure a hand is a few pixels, so no pose could tell a palm up from a palm down. `wristOf` picks a close-up from the name of the exercise, for the two saved wrist movements only. Nothing new is saved, so plans that are there change too and an older release still reads them. A name for neither side keeps the whole figure. Alternative: new movement keys, refused because every saved step would need a new choice.
- **What is drawn.** Extensors with a weight have the palm down, flexors the palm up. Without one, the other hand bends the fingers down for extensors and up for flexors. These are the common forms. The physiotherapist's version can differ, and an upload still replaces a drawing.
- **Figures.** `figures()` splits a target into value and unit. `size()` stays one line for forms and for earlier plans.
- **Cost.** Everything went from 839,620 to about 843,800 bytes. Limits in `scripts/bundle.ts` rose to 844,500 and 301,500 compressed. What loads first has its old limit.
- **Source.** `web/features/exercises/wrist.ts`, `WristIcon.tsx`, `web/features/agenda/StepFigures.tsx`, `tests/unit/stepFigures.test.ts`, `tests/e2e/stepFigures.test.ts`.

## CALM-4 · The Planner screens that were left out

- **Problem.** The owner found six Planner views that the redesign had missed. They were never opened in the review pictures: folded parts, the whole entry form and the end of a week.
- **Indents.** The card style also matched the groups of fields in the entry form, which gave them its padding and border. They are left out of it now.
- **One choice.** Entries, Plan week and Templates are one row in the look of every other choice. The days shown stand below "Entries", and the ways to earlier and later ones below the list.
- **No idle bar.** The save bar of a week is there only with something to save or answer. A screen reader still hears "No changes to confirm."
- **Routine first.** A new entry offers the saved routines. One tap sets title, area, type and length, and attaches the routine through the same draft as "Use routine", so nothing new is saved. Its exercises stay folded.
- **One name on each line.** The owner found names run together by dots hard to read. A template lists its entries with their times, an empty day gives their number, and what a day lacks unfolds to a list.
- **Check boxes.** Drawn by the app, since an iPhone draws its own in black inside the edge of a field.
- **Guard.** `snapshot` in `tests/helpers/app.ts` fails when a button is narrower than its words, so every pictured screen is checked.
- **Cost.** Everything went to about 847,400 bytes. Limits rose to 848,000 and 303,000 compressed.
- **Source.** `web/features/planner/PlannerViews.tsx`, `web/features/agenda/RoutineStart.tsx`, `web/features/week`, `tests/e2e/plannerLook.test.ts`.

## WEEK-1 · A simple Plan week

- **Problem.** The owner found Plan week too complicated. Two folded boxes stood above seven days in one long scroll, each with its gaps and free time.
- **One day.** Below 1100 pixels a strip chooses the day, and a dot marks one with entries, in the accent colour while they are not saved. The same weekday stays when the week changes. Copying into an empty day goes to the first day that was filled.
- **Add where you look.** "+ Add" opens the usual entry form for the day, where a routine is one tap. It saves at once, like every new entry, and is not part of the preview.
- **Left out.** The end time of a row, which its details show. "For" beside a template, since Templates fills one day. Free time and missing entries share one folded line. "This week" shows only from two weeks away, as an arrow does the rest.
- **Cost.** Everything went to about 849,600 bytes. Limits rose to 850,500 and 304,000 compressed.
- **Source.** `web/features/week/DayStrip.tsx`, `WeekPlan.tsx`, `tests/e2e/plannerLook.test.ts`.

## BLOCK-1 · From, to and repeat

- **Problem.** A time block asked for a length, and had no repeat. The repeat of CALM-4 and before was for tasks only, and the form hid it once "Time block" was chosen.
- **From and to.** `web/ui/FromTo.tsx` shows two times and hands on the start and the length, so the saved fields are the same. Moving the start keeps the length. An end before the start is on the next day, which the form says. A task without a time keeps its length field.
- **Left as they are.** A ride logs a measured length. A content or study session may have a length and no time.
- **Repeat.** It ends on a date, not after a number. Each day is an entry of its own, as before, so one can be moved or done alone. At most 90 fit in one save with what is in them. A day that already has the same title, time and type is left alone, so a second save adds nothing twice.
- **Templates.** Routines are saved in the order in which they were added, and shown by their start (`byStart` in `web/features/planner/schedule.ts`). The editor sorts when it opens, so no row jumps while a time is typed.
- **Workout.** Every block in Planner showed a workout type, since a new entry starts there. An office block showed it too. Now only Health shows it, and "Add a workout" under More options moves the block there.
- **Its own weekday.** It counted always, so Monday could not be taken out of a block on a Monday. Now it can, and the entry goes to the first chosen day that is free (`repeated`). The form says so first. One that is done stays.
- **Not a series.** Entries of a repeat are not linked. "Remove this and 3 later" finds later pending ones with the same title, time and type. Blocks of a template do not repeat here, since templates do that.
- **Cost.** Everything went to about 854,100 bytes. Limits rose to 856,000 and 306,500 compressed.
- **Source.** `web/features/planner/repeatTask.ts`, `RepeatEntry.tsx`, `web/shared/spans.ts`, `tests/unit/plannerAudit.test.ts`, `tests/e2e/plannerLook.test.ts`.
