# System design

A walkthrough of how Deeksha works and why, for design reviews and interviews. Entries marked *retrospective* explain a choice whose alternatives were not written down at the time. The others come from notes made while the work was done, kept in [DECISIONS.md](DECISIONS.md) for ENG-02A to ENG-06 and in [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) for what came before. Numbers were measured with synthetic data and say where.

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
- `entries`, `day_modes`, `routine_templates`. The agenda, as columns.
- `records`. Everything else a person tracks: a kind, an ID, perhaps a parent, and a JSON body. A foreign key within the same owner ties a child to its parent.
- `households`, `members`, `shared_records`, `tick_order`. At most two members, by a seat number that must be 1 or 2 and is unique.
- `media`. Uploaded clips, as bytes, so one backup covers everything.

**Why JSON bodies?** *Retrospective.* Records are always read together and never searched in SQL, so columns would buy little and cost a migration for each new field. The price is that the database cannot check a body. The contracts do, at the only place that writes. If reports ever run in SQL, the fields they use should become columns.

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

## Limits and growth

Measured in ENG-02 with about 30 rows a day, the app at 0.5 CPU and 256 MiB, on a faster machine than the NAS:

| History | Size of a full read | Median time | Peak app memory |
| --- | --- | --- | --- |
| 1 year | 4.0 MB | 0.38 s | 139 MiB |
| 3 years | 11.9 MB | 1.3 s | 245 MiB |
| 5 years | 19.7 MB | 2.1 to 2.4 s | Killed in 2 of 3 runs |

The page loads the whole history, which makes every screen simple and search instant. It stops working after about three years. The next step is a recent window plus the older rows that a screen really needs, such as the last session of an exercise. It needs no new service.

The refactoring did not change speed in a way that could be measured. Three runs each of the sample demo before (022ae19) and after ENG-06, with a 299,500 byte read: the median was 26 to 28 ms for both, and 95% finished within 37 to 40 ms for both. Memory varied more between runs than between versions (473 to 532 MiB and 485 to 549 MiB, including the in-memory database that production does not use). The built app grew by 0.3%, from 505,409 to 506,689 bytes of scripts and styles.

With more households, the order would be: bounded reads, compression in the proxy, more than one app process (the counts of sign-in and invitation attempts and the limit of one upload at a time live in memory and would have to move), then read replicas. Nothing suggests that more is needed here.

## Security and privacy

- The owner of a statement comes from the session, never from the request. Someone else's file, link or meal is answered like a missing one.
- A change needs the exact origin, and the session cookie is not readable by scripts.
- Uploads are recognized by content, not by name or type, and limited in size and in total.
- The log has time, path, status and an error code. Never bodies, names or messages.
- Known gaps: attempts are limited by name only (AQ-21), there is no password change (F29), and restoring an export is not possible yet (F19).

## Questions to expect

1. **Why not CRDTs for the grocery list?** A line says bought or not, for the amount that was needed then, and "the last tap wins" is what two people expect. The order of taps from one page and a counter are enough. Lists that merge text would be another matter.
2. **What if the server dies after saving but before answering?** The page does not know. After a tick it reads again, and the saved state shows. After a save it says that saving failed and keeps the form open. Saving again carries the old revision, so the server answers 409, the page reads, and the person sees what is there. Nothing is applied twice.
3. **Why is a conflict refused and not merged?** Two versions of a meal cannot be merged without asking. The app keeps the draft and shows the other change.
4. **How do you know the refactoring broke nothing?** Three kinds of proof: identical output for moves, old against new for rules and requests, and tests that were seen to fail.
5. **What would you do first with real traffic?** Bound the full read. It is the only number here that gets worse every day.
6. **What is not proven?** The NAS itself, Docker, PostgreSQL 17, backup and restore, Safari and real phones.
