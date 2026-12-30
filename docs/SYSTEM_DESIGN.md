# System design

A walkthrough of how Deeksha works and why, for design reviews and interviews. Entries marked *retrospective* explain a choice whose alternatives were not written down at the time. The others come from notes made while the work was done, kept in [DECISIONS.md](DECISIONS.md) for ENG-02A to FIX-02 and in [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) for what came before. Numbers were measured with synthetic data and say where.

## Two minutes

Deeksha is a private planner for two people. Each has an agenda, routines, study topics, job applications, training and food. The two can share one household: a week of meals and a grocery list that both use at the same time in different aisles.

It runs on a home NAS next to more important software, so it gets half a CPU core and 256 MiB. That rules out most of the usual answers. There is one Node process, one PostgreSQL, no framework, no cache and no push channel. The interesting problems are correctness: two devices editing one account, two people ticking one list over slow connections, and history that must not change when a recipe does.

## Requirements

| Requirement | What it leads to |
| --- | --- |
| A save lands completely or not at all | One SQL statement for each write |
| No device silently overwrites another | Revisions, and a refusal that keeps what was typed |
| Shopping together feels instant | Ticks show at once and are reconciled later |
| The past stays as it was | Dated copies, never links to something editable |
| One person never sees the other's private data | The owner comes from the session, in every statement |
| Unknown is not zero | `null` for "not recorded", from the form to the chart |
| 0.5 CPU and 256 MiB | No extra services, streams for files, small bundles |

Out of scope: more than two people in a household, offline use, public sign-up.

## Data

- `users`, `sessions`. A password is a salted scrypt digest, a session a hash.
- `entries`, `day_modes`, `routine_templates`. The agenda, as columns. A removed entry keeps its row and has the day of removal.
- `records`. Everything else a person tracks: a kind, an ID, perhaps a parent, and a JSON body. A foreign key within the same owner ties a child to its parent.
- `households`, `members`, `shared_records`, `tick_order`. At most two members, by a seat number that must be 1 or 2 and is unique.
- `media`. Uploaded clips, as bytes, so one backup covers everything.

**Why JSON bodies?** *Retrospective.* Columns would cost a migration for each new field. The price is that the database cannot check a body. The contracts do, at the only place that writes. Since ENG-07 some figures are worked out in SQL. Indexes on expressions such as `body->>'day'` were enough for that, so the fields did not have to become columns.

## Decisions

### Saving with a revision

- **Problem.** The same account is open on a phone and a laptop.
- **Choice.** Every write names the revision it was built on. The statement raises the revision only if it still matches, and every insert in it selects from that row. If it does not match, nothing is written and the answer is 409.
- **Reasoning.** It is optimistic concurrency control. Conflicts are rare for one person, so holding locks while someone types would cost more than it saves. One statement needs no transaction held across round trips.
- **Alternatives.** *Retrospective.* A lock on the open form fails when a phone goes to sleep. Last write wins loses data without a word. Merging by field needs a rule for each field.
- **Trade-off.** One counter for the account means that unrelated changes on two devices also conflict (F13 in the audit).
- **Failure mode.** The page reads again, keeps the form open with its draft and says what changed. The next save goes through.
- **Tests.** `e2e/planner` "a form keeps its draft when another device saves first", `integration/api` "records are checked, saved once for a revision and owned".
- **Code.** `src/planner.ts`, `src/records.ts`, `web/app/accountState.ts`.

### Two counters for a household

- **Problem.** One person changes Thursday's dinner while the other ticks milk. With one revision, each tick would refuse the other's edit.
- **Choice.** Meals use `households.rev`. Ticks use `households.ticks`, which counts but never refuses. A tick is ordered only against earlier taps from the same page.
- **Trade-off.** The page holds two versions of one household and has to combine them, which is where the hardest defect came from.
- **Code.** `src/household.ts`, `web/features/household/pendingTicks.ts`.

### Copies for the past

- **Problem.** A recipe or an exercise plan changes. Last week's log must not.
- **Choice.** Planning copies the recipe or routine into a dated record, and logging copies it again. The parent is only a pointer back.
- **Trade-off.** More storage, and "same meal" has to be defined by a pointer and a date. A shared meal moved to today once looked as if it had been eaten today, because only the pointer was compared.
- **Tests.** `e2e/routines` "a dated plan is logged from Today and outlives its routine", `e2e/household` "a logged meal that moves to today is not logged today".

### Polling, not a push channel

- **Choice.** The two shared screens ask every five seconds while visible. The question carries the last known counters, and the usual answer is "same" after two small indexed queries, one for the session and one for the counters.
- **Reasoning.** *Retrospective.* Two people produce at most 24 small requests a minute. A socket would need reconnecting, a second path for access checks and a proxy that supports it.
- **When to change it.** With many households, or when seconds matter.

### Types and checks in one place

- **Problem.** The type of a record and its validator were written apart and had already come to disagree.
- **Choice.** `shape<T>` asks for exactly one check for each field of `T`, so a forgotten field does not compile. A schema library was considered and would have added a dependency to the browser and a rewrite of every rule.
- **Evidence.** 89,274 altered records got the same verdict from the old and the new checks.
- **Limit.** It compares names, not meaning, so a test sends one full record of every kind.
- **Code.** `src/contracts/`.

### Features that only look down

- **Problem.** Sixteen screens in one folder imported each other's forms, and the main file held 1,082 lines.
- **Choice.** One folder for each area and a fixed order. A feature may use the ones after it. A short script checks this, with the TypeScript compiler that was already there.
- **Alternative.** *Retrospective.* Packages for each area would enforce the same with build steps and version files, which is a lot for one person.
- **Evidence.** The move itself was proven by its output: the same bytes of styles, and 320 screens compared before and after.

### A server that is a function

- **Problem.** The server connected and listened on import, so a test had to start a process.
- **Choice.** `createApp(query, settings)` returns the request handler. Tests give it an in-memory PostgreSQL (PGlite) and a free port. Each area receives the owner and returns a status and a body, so it cannot forget the session check or write a header. Media is the exception: it streams, so it handles the request and checks the session itself.
- **Limit.** The tests have never run against the real PostgreSQL 17 of the NAS.

## Case studies

### The list that disagreed

**Symptom.** Two phones showed a different state for milk, and stayed that way.

```mermaid
sequenceDiagram
  participant A as Phone A
  participant S as Server
  participant B as Phone B
  A->>S: tick milk (count 1)
  Note over S,A: the answer is slow
  B->>S: untick milk (count 2)
  A->>S: anything new?
  S-->>A: count 2, milk not bought
  S-->>A: late answer: your tick is saved, count 1
  Note over A: the old client showed "bought" here, for good
```

**Root cause.** A laid its own tap over the newer state but kept the newer counter. Every later question was then answered with "same".

**First idea, and why it was not enough.** Ordering the writes on the server fixes taps that arrive out of order. Here the writes were in order. Only an answer was late.

**Fix.** Keep what the server said and the taps still waiting apart, and compute the screen from both. The answer to a tap says which count includes it. Once a server state has reached that count, that state wins, because it already contains the tap and perhaps something newer.

**The idea behind it.** An acknowledgement says "your write is in version n". It says nothing about what the value is now.

**Regression test.** `e2e/groceries` "a late answer to a tick gives way to a newer change" holds the answer back in one browser while the other one unticks. `unit/household` checks the rule with plain inputs.

### The read that brought back the past

After a failed tick the page reads everything again. A slow read could finish after a newer save and replace it. Comparing counters fixed most of it, but a review found a case without a counter: a household that had just been left came back. The page now counts its own changes and reads again if any happened meanwhile. Version numbers order only the changes that raise them. Source: `readSettled` in `web/app/accountState.ts`.

### The connection that ended the server

Closing an idle database connection stopped the process, because an `error` event without a listener throws in Node. The fix is one line. The test is a socket that speaks just enough of the PostgreSQL protocol and then hangs up. In review, the first version of the new log could be made to print part of an error's message, which may quote private text. Source: `src/database.ts`, `src/log.ts`.

### The test that could not fail

One browser test of about 2,500 lines ran every workflow in order. Splitting it into 42 kept every scenario by name, and all of them passed. A reviewer then broke the app on purpose and found five places where a new test still passed, for example because its week held no finished block whose status could be copied by mistake. A passing test shows little until it has been seen to fail. Source: `tests/e2e/week.test.ts`, [TESTING.md](TESTING.md).

### Two screens, two totals

**Symptom.** Health showed a 60 kg lift. Progress and the weekly export did not, after the plan of that block was replaced.

**Root cause.** "Archived" had two meanings. For a log it means "this did not happen". For a plan it means "this is no longer what I will do", and the work in it did happen. One screen filtered plans, the other did not.

**Fix.** One module decides which plans count and which work belongs together. Rehab, goals and adherence share `sessionsOf`. Lifts are dated by the log and group by block and day. Counting everything would only have changed the defect: a block done again with its new plan would have counted twice.

**Regression tests.** One set of records goes through Health, goals, Progress and the export in the same test, and fails when they disagree. The first version still let them: a review found a session that Health called finished and Progress called partial, because the second plan had finished what the first began. Source: `sessionsOf` in `web/features/health/sessions.ts`, `tests/unit/replacedPlans.test.ts`.

### The history that filled the memory

**Symptom.** With five years of made-up use, the first page load ended with an error. PostgreSQL had been killed at its limit of 384 MiB. With ten years, no load ever succeeded.

**Root cause.** One request returned everything a person had ever saved. PostgreSQL built it as a single JSON value, Node held it as text, and the browser as objects. All three grew with every day of use. The same request ran after each conflict, and every change of a shared meal sent the other person all shared history.

**Why not just page it?** Paging keeps the server alive, and the browser still ends up with everything. The question was what a screen needs, not how to cut the answer.

**Design.**

```mermaid
flowchart LR
  Start["Start: 8 weeks, all ahead, all in use"] --> Page["The page"]
  Days["Earlier days, with what belongs to them"] --> Page
  Lists["Lists and search, page by page"] --> Page
  Figures["Figures over all years, from SQL"] --> Page
  Page -->|"save + revision + rows it never saw"| Server["Server"]
  Server -->|"streamed export"| File["File"]
```

1. *Window and closure.* The start holds the days from eight weeks ago and everything pending. A row brings the rows without which it would be wrong: a late log its plan and its block, an interview its job. Cutting by date alone would have lost those without a word.
2. *Figures in SQL.* The count of sessions, the last time of an exercise and the next recall need all years. The server works them out and sends the result.
3. *Pages by position.* Lists continue after the last row, by day, time and ID, so a row that is added meanwhile moves nothing. A page ends at 5,000 rows or 1.5 million characters.
4. *Database.* Eight indexes, no new table and no changed row: by day, by block, by parent, by area, and small partial ones for what is open. Records stay JSON, and the indexes are on expressions such as `body->>'day'`. A one-row save still takes about 1.5 ms.
5. *What the browser keeps.* The start, the screens that are open, and the last three that were closed. This is the only cache. Its rule is the revision that was there before: every answer says at which revision it was read, the newer version of a row counts, and an older answer is asked for again.
6. *Saving without knowing everything.* "I see no log for that night" used to be a fact. It can now mean "not loaded". A save therefore names the rows it believes are new, and the server refuses if one exists.
7. *Export.* A database cursor in one read-only snapshot, 200 rows at a time.

**Accuracy.** The same figures were computed from complete data by the old code and by the new one, on made-up histories with the awkward cases: logs of an old block made today, exercises that changed category, ties, entries without a date, two accounts with the same IDs. 18 deliberate mistakes in the server were all caught.

**What the review found.** The first version kept a saved row and dropped what came with it when its screen closed. An interview added to an old job disappeared from Today until the next reload. The rule "a row comes with what it needs" existed on the server only. The page now follows it too, and a test compares the page with a fresh read after each such save.

**What the measurements missed.** The benchmark analyzed its tables first. Without that, as right after an import, PostgreSQL joined every log with every topic and needed 7 to 11 s. Both queries were rewritten and now take about 0.2 s without statistics.

**Results of ENG-07.** Median of 15 requests, with the limits of `compose.yaml` around Node 22 and PostgreSQL 16 on a cloud machine. These are not Docker and not NAS measurements. The data is synthetic, about 30 rows a day and a new topic almost every day.

| History | Start before | Start now | Size before | Size now | PostgreSQL peak before | now | App peak before | now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| New account | 8 ms | 14 ms | 0.16 MB | 0.16 MB | 45 MiB | 60 MiB | 47 MiB | 53 MiB |
| 1 year | 0.40 s | 0.06 s | 4.87 MB | 0.99 MB | 268 MiB | 88 MiB | 210 MiB | 68 MiB |
| 3 years | 1.39 s | 0.10 s | 14.44 MB | 1.46 MB | 384 MiB, killed | 110 MiB | 221 MiB | 66 MiB |
| 5 years | 2.65 to 2.71 s | 0.13 to 0.14 s | 24.03 MB | 1.93 MB | 384 MiB, killed | 135 to 143 MiB | 250 to 254 MiB | 82 to 84 MiB |
| 10 years | Never answered | 0.25 s | – | 3.39 MB in 2 | 384 MiB, killed | 175 MiB | – | 102 MiB |

The peaks include six starts at the same moment. Before, none of the six were answered from three years on, and with five years the first request of every run failed. Now all were answered at every size. With three years the old database died only with six at once.

| With five years | Before | Now |
| --- | --- | --- |
| After a conflict | 24.03 MB, 2.7 s | 1.93 MB, 0.13 to 0.15 s |
| After a change of a shared meal | 4.65 MB, 0.30 to 0.39 s | 0.19 MB, 0.005 s |
| Eight weeks a year ago | Already there | 0.58 MB, 0.035 s |
| List of all gym exercises | Already there | 6 kB, 0.10 s |
| 32 steps of eight weeks back, one after the other | Already there | 18.2 MB in 32, 1.4 s, app peak 65 MiB |
| Complete export | From the memory of the page | 26.8 MB, 0.65 to 0.74 s, app peak 67 MiB |
| Statements for a start | 4 | 9 |
| Memory of scripts in the browser: Today, then Planner | 24.2 and 63.7 MB | 4.8 and 6.9 MB |
| The same after 40 weeks back in Progress, then Learn and Career | 25.4 MB | 9.1 MB |

The browser was Chromium with an in-memory database behind it, one run each, after a garbage collection.

**After FIX-02.** The same benchmark, old and new in turn on one machine, twice, with five years of data: a start took 161 to 173 ms before and 171 to 174 ms after, with 1.93 MB and app and database peaks of 86 to 89 and 131 to 152 MiB for both. This machine was slower than the one of the table above, so compare within a run only. Planner drew 49 rows instead of 519 and used 5.7 instead of 7.2 MB in the browser.

**In Docker.** The image from the `Dockerfile` with PostgreSQL 17 and the limits of `compose.yaml` answered a start with five years of data in a median of 151 ms, 211 ms at most of 15. All of six starts at once were answered, the app peaked at 86 MiB, and nothing was restarted. PostgreSQL used its 384 MiB in full, nearly all of it file cache that it gives back.

**What Docker showed that the benchmark had not.** The restored backup answered in 3.5 s. A restore counts the rows while it builds the indexes, and knows nothing about their contents. In that state two indexes look equally good for a lookup by key, and PostgreSQL took the one that reads 1,900 rows. The earlier test without statistics had tables that were never counted, where the guess was right by luck. The server now runs `ANALYZE` when it starts.

**What it costs.** Screens of older days wait for an answer and need a state for loading and one for failing. The start of a new account is slower by 6 ms. Going back week by week in Progress asks for eight weeks at each step, so someone who does that for a year receives more in total than before. The app grew from 508 to 528 kB of scripts and styles before compression.

**What a second review found.** The export was bounded by rows, not by bytes, so a few hundred very long notes could still end the server. It now reads long rows one at a time. And a shared meal from long ago offered to be logged again, because the page took "not loaded" for "not logged", the very mistake that point 6 is about. The rule existed for saving and not yet for what a button offers.

**What still grows.** Topics all come at the start, because Learn decides from them what is due. With a new one almost every day they are about 1 MB after five years, half of the start. Ending or paging old topics would be the next step. The list of exercises reads every log and takes 0.2 s after ten years.

### The entry that must not come back

**Symptom.** Nothing could be removed. The obvious fix, `DELETE`, would have been undone by the app itself: templates make the blocks of a day when it is planned, and skip a block only if its ID exists.

**Design.** Soft deletion, where the row that stays has three jobs.

1. *It reserves its ID.* A block's ID is its date and its slot, so making a day twice makes nothing twice. The removed row is the exception to the recurrence, without a table of exceptions.
2. *It holds the history.* Sets, rides and recalls point to the block. They were done, so they count in every figure after the removal. The block itself no longer counts as planned.
3. *It makes undo cheap.* Restoring clears one column. The status and the logs never left.

**Concurrency.** Removing is a save like any other, with the revision of the account. If another device saved first, the server answers 409 and nothing changes. Undo sends the entry as it is by then, not a copy from before, so it cannot bring back an old note or time.

**Where it can go wrong.** Every list, count and index has to leave out what is removed, and the plan of a day has to see it. That is why the page keeps two views of the same rows, `active` for showing and all for planning. The week view was the case that needed most care: copying a week must skip a removed block, and must not reuse its ID.

**Upgrade and rollback.** Adding a column without a default changes only the catalog, whatever the size of the table. The version before works on the new table. This was run with the real image and PostgreSQL 17: upgrade, removal, rollback, a save by the old server, and forward again. The entry was still removed.

### The drink that was counted twice

**Symptom.** On a weak connection a drink of 500 ml became 1,000 ml. This document said that nothing is applied twice, and nobody had tried it.

**Root cause.** The server had saved, and its answer was lost. The page said that saving failed. The next try was refused, since the revision had moved, and the one after it was accepted, with a new ID. Each step was right by itself. The form made its ID at each submit, so the second drink was a different row.

**Design.** The ID is the idempotency key. A form draws its IDs once and keeps them while it is open, by kind and order, so each try writes the same rows. What was corrected in between replaces what was saved first. The next form draws new ones, so two equal drinks are still two.

**Alternatives.** A table of request keys on the server would need its own cleaning up, and the rows already have keys. Sending again without asking would need the same IDs, and would hide a conflict.

**Where it stops.** Buttons without a form, such as Log again, make a new ID for each tap. After a lost answer the next tap is refused and shows what was saved, so the person decides.

### The page that slept through midnight

**Symptom.** A phone tab left open overnight showed yesterday, and new entries went there.

**Root cause.** The day was read once, when the page opened. A timer for midnight would not have helped, since a phone stops timers of a hidden page.

**Design.** Three signals ask the same question: a slow interval, focus, and the page becoming visible. The day moves only if the person was on the day that has just ended and is not typing. "Today" is a day in India, wherever the phone is.

## Limits and growth

A start no longer grows with the days that were logged, only with what is in use ([the case study](#the-history-that-filled-the-memory) has the numbers). The first limit to be reached is now the list of topics. ENG-02 had measured 1, 3 and 5 years with lighter rows on the same limits: 4.0, 11.9 and 19.7 MB, with the app killed in 2 of 3 runs after five years.

The refactoring did not change speed in a way that could be measured. Three runs each of the sample demo before (022ae19) and after ENG-06, with a 299,500 byte read: the median was 26 to 28 ms for both, and 95% finished within 37 to 40 ms for both. Memory varied more between runs than between versions (473 to 532 MiB and 485 to 549 MiB, including the in-memory database that production does not use). The built app grew by 0.3%, from 505,409 to 506,689 bytes of scripts and styles.

With more households, the order would be: compression in the proxy, more than one app process (the counts of sign-in and invitation attempts and the limit of one upload at a time live in memory and would have to move), then read replicas. Nothing suggests that more is needed here.

## Security and privacy

- The owner of a statement comes from the session, never from the request. Someone else's file, link or meal is answered like a missing one.
- A change needs the exact origin, and the session cookie is not readable by scripts.
- Uploads are recognized by content, not by name or type, and limited in size and in total.
- The log has time, path, status and an error code. Never bodies, names or messages.
- Known gaps: attempts are limited by name only (AQ-21), there is no password change (F29), and restoring an export is not possible yet (F19).

## Questions to expect

1. **Why not CRDTs for the grocery list?** A line says bought or not, for the amount that was needed then, and "the last tap wins" is what two people expect. The order of taps from one page and a counter are enough. Lists that merge text would be another matter.
2. **What if the server dies after saving but before answering?** The page does not know. After a tick it reads again, and the saved state shows. After a save it says that saving failed and keeps the form open. Saving again carries the old revision, so the server answers 409, the page reads, and the person sees what is there. Saving once more writes the same rows, because a form keeps the IDs of what it makes for as long as it is open. Nothing is applied twice.
3. **Why is a conflict refused and not merged?** Two versions of a meal cannot be merged without asking. The app keeps the draft and shows the other change.
4. **How do you know the refactoring broke nothing?** Three kinds of proof: identical output for moves, old against new for rules and requests, and tests that were seen to fail.
5. **What would you do first with real traffic?** Measure the start on the NAS, then stop sending finished topics. They are the only part of the start that grows with use.
6. **Why did the database die and not the app?** It built the whole answer as one value, next to the rows it read. Its limit was the first to be reached with six starts at once, and from five years on with one. Earlier runs with other data killed the app instead. Fixing one of them alone would have moved the failure.
7. **Why a window and not virtual scrolling or a cache?** Those change what is drawn or how often it is fetched. The cost was in reading, sending and holding rows that no screen showed.
8. **How do you page when rows change meanwhile?** By position in a fixed order, never by offset, and with the revision on every page. If it moves during a start, the start is read again.
9. **How do you know no figure became wrong?** The old code computed the same figures from complete data. The tests hold those numbers, and the server was broken on purpose to see them fail.
10. **How can a page save safely when it does not know everything?** It says what it does not know. The server compares that with what exists and refuses.
11. **When would you add summary tables?** When a figure over all years takes longer than people wait. Today the slowest takes 0.1 s after five years, and a summary would have to follow every edit of an old log.
12. **How can a fast query become slow without a change to it?** PostgreSQL chooses a plan from statistics. After an import there are none. Test in that state as well.
13. **Why not simply delete?** The row is what stops the template from making it again, and what the logs point to.
14. **How do you roll back a schema change?** By only adding what the old version ignores, and by running the old statements on the new table in a test.
15. **What do you do when a size limit is reached?** First move code out of the first load. Then raise the limit that no longer says anything about what a person waits for, and leave the other.
16. **What is your idempotency key?** The ID of the row, made when the form opens and not when it is sent. Trying again writes the same row.
17. **Why test with other scripts?** A character is not a byte. An export that worked for years of English stopped with Hindi, and only with a slow reader.
18. **What happens when the container is stopped?** Node as the first process of a container gets no default for SIGTERM. The server closes its door, finishes what it is answering and ends.
19. **Your tests run on an in-memory database. What do they miss?** Anything two connections do at once. Three races in the household passed there and failed on PostgreSQL 17: both leaving, two ticks, and a meal shared during a join. The same tests now run on either.
20. **What is not proven?** The NAS under load together with Immich, and the full list of checks in Safari on real phones. The owner reports that one iPhone reaches the app through the certificate gate. Docker, a backup and a restore were tried in the cloud before the private launch review fixes.
21. **Why did revision checks miss a deadlock?** Each person locked their own household before asking for the other's lock. Neither transaction could reach its revision check. A PostgreSQL 17 test delayed both updates and reproduced SQLSTATE `40P01`. Joining now checks eligibility, locks both rows in ascending ID order and checks both revisions before moving meals. One reciprocal join succeeds and the other is refused. A refused join changes neither revision.
22. **Does a browser timeout mean the write failed?** The database can commit before the response stalls. The browser releases the form, retains its draft and reports uncertainty. It never automatically resubmits. In Edge we withheld a response after committing 500 ml, then checked that a manual retry through conflict resolution left exactly one record. Closing and recreating a form can still generate fresh IDs (R9).

### Why wait for PostgreSQL before running the schema?

Compose started the containers together during a restart on Windows. The app tried its first schema statement before the database name resolved. Docker restarted it once. A health check at initial creation did not prevent this race. The server now tries a read-only query up to ten times with a one-second pause for transient DNS, connection and database startup failures. Each connection has its own timeout. Authentication failures surface immediately. Schema statements and saves are never replayed by the probe.

The Windows Docker rehearsal included a restart, replacement of both containers, rollback and a separate restored database. Both accounts retained private entries and shared membership. A persistent volume survived recreation. Restoring a separate dump also proved the backup could be read. Neither protects against losing the entire pool when the only copies are on that pool.

## Learn · ongoing recall and corrections (F17, F31)

The learning date anchors the first five reviews. After a successful review on or beyond day 30, schedule the next one 30 calendar days from the actual review. A miss in either direction still takes priority and schedules a retry the following day. An old topic has one overdue review, even after a year away. This keeps the calendar bounded and avoids generating speculative rows.

**Why can the startup query still load just the latest recall day?** The next date depends on the learning date and latest results by direction. An edit can move the latest recall behind an older one, so the topic drawer loads the complete history for that topic before offering corrections. The editor writes the existing log ID through the revision-checked record save. A corrected first attempt leaves the explicit learning date in the topic editor. Tests in records.test.ts cover persisted identity, time and dates. The two-year synthetic fixture in historyFigures.test.ts has 396 additional due topics under the continuing schedule.
