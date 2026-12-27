# Technical audit

The findings of ENG-01 and ENG-02 as they were reviewed, before the refactoring of ENG-02A to ENG-06. Paths and line numbers belong to that time. [AUDIT_STATUS.md](AUDIT_STATUS.md) says what has been resolved since, and [ARCHITECTURE.md](ARCHITECTURE.md) describes the code today.

## Evidence and priorities

Measured with the TypeScript compiler API at the audit commit. Spans below are end line minus start line. They identify places to inspect, not acceptance thresholds.

| Location | Observation | First safe boundary |
| --- | --- | --- |
| `tests/main.test.ts` | One callback spans 2,833 lines. Browser scenarios run inside an environment check. | Inventory scenarios and their setup. Prove a household test runs alone with two fresh accounts. |
| `web/main.tsx` | App spans 1,014 lines. The file contains 12 explicit uses of `any`. | Separate typed requests from state transitions. Keep one owner for account and household revisions. |
| `Progress.tsx` | Progress spans 774 lines across four views. | Extract the four views with typed inputs. Keep the selected week and measure in their common parent. |
| `web/Food.tsx` | Food spans 523 lines. Day, shared planning and logging depend on common state. | Keep the selected day and week stable across tab changes. Separate presentation from meal actions. |
| `trackTypes.ts`, now `src/contracts` | 1,028 lines of record definitions and runtime rules used on both sides. | Migrate one domain's types and validators together. Preserve existing JSON and parent rules. |
| `src/server.ts` | The HTTP callback spans 307 lines. | Keep origin, session and size checks centralized. Extract route handlers behind those checks. |

Some long files hold data. `Move definitions` already explain their coordinate system. Splitting that catalog solely to reduce line count would add churn to deferred work.

## What the Progress pilot showed

Three files moved and import paths changed in four files. The built app is byte-identical to the one before the move, so lazy loading, CSS order and behavior cannot differ. All 64 test names remained. Shared files still in `web/`, such as `career.css`, `track.ts` and `training.ts`, are now reached through `../../`. Moving a second area first would repeat that, so shared dates, record styles and form helpers should move before it (AQ-12, AQ-14).

## Independent review

Reviewed at `d3e6215` without changing code. Line numbers refer to that commit. Measured means it was run, Source means read but not reproduced. IDs starting with F are in the [functional audit](FUNCTIONAL_AUDIT.md). These are the findings as reviewed. [AUDIT_STATUS.md](AUDIT_STATUS.md) says what has been resolved since.

### High

**AQ-01 Whole history on every load.** `/read` (`src/server.ts:285`) returns every entry, record and shared record without a limit. The client calls it on load, after each conflict and after a failed tick. The table is synthetic heavy use of about 30 rows a day, with the app at 0.5 CPU and 256 MiB.

| History | Response | Median time | Peak app memory |
| --- | --- | --- | --- |
| 1 year | 4.0 MB | 0.38 s | 139 MiB |
| 3 years | 11.9 MB | 1.3 s | 245 MiB |
| 5 years | 19.7 MB | 2.1 to 2.4 s | Killed for lack of memory in 2 of 3 runs |

A one-item save took about 3 ms. Load current data and a recent window, and keep what needs older rows: recall schedules, the last session, the FTP in force. Measured with Node 22 and PostgreSQL 16 on a faster machine than the NAS. ENG-07. Same issue as F20. **Resolved locally on 27 December 2026**, with measurements in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md).

**AQ-02 Interface tests are one browser callback.** `tests/main.test.ts:317-2910` runs only with `BROWSER_TEST`. No standard test loads a `.tsx` file. The standard suite does not reach the cycling, sleep, learning, career, strength, rehab, focus and creative calculations in `progressMetrics.ts`. An early failure hides every later scenario. Add plain-input tests for every measure and one standalone Progress scenario before splitting the component. ENG-02A. Measured.

**AQ-03 Planner renders every dated entry.** Same issue as F7. FIX-02. Measured. Resolved 27 December 2026 with F7.

### Medium

| ID | Finding and evidence | Action | Milestone | Status |
| --- | --- | --- | --- | --- |
| AQ-04 | A dropped idle database connection stops the app. The pool in `src/server.ts:45` has no `error` listener. | Add a listener that logs. | ENG-02B | Measured |
| AQ-05 | Server exceptions become a bare 500 and are never logged (`src/server.ts:374`). | Log time, path, status and error code. Never bodies, names or cookies. | ENG-02B | Source |
| AQ-06 | After a failed grocery tap, the full read can replace a newer save on screen (`web/main.tsx:414`). The regular refresh guards against this. Storage stays correct. | Apply a snapshot only if no revision in it is older. One tested function for all callers. | ENG-02B | Source |
| AQ-07 | A server failure on load looks like being signed out, and an expired session has no way back. See F18. | Errors that carry their status. | ENG-03B, FIX-04 | Measured |
| AQ-08 | `App` owns account, planner, records, household, navigation, drafts and requests. State is rebuilt from values captured at render, safe only while one `busy` flag blocks everything else. Conflicts are recognized by their message text. | Extract typed requests, then pure state transitions, then a session hook. Keep one owner for revisions and add no state library. | ENG-03B | Source |
| AQ-09 | Requests and responses are untyped (`web/main.tsx:47`, `src/home.ts:78`). There are 24 uses of `any` in application code, 12 of them in `main.tsx`. | One types-only map from path to request and response, shared by server, client, tests and the demo script. | ENG-03B | Measured |
| AQ-10 | Any household change sends all shared history to the partner: 1.2 MB after one year, 3.6 MB after three. | Send a window of weeks plus templates. | ENG-07 | Measured, resolved 27 December 2026 |
| AQ-11 | Three definitions of a completed rehab session. See F10. | Name each rule and keep them together. | FIX-01 | Measured |
| AQ-12 | Day shifts, week starts, the IST offset, pound conversion and the 5 MB limit are each written more than once. They agree today. | One browser-safe `dates.ts` and one conversion to kilograms. | ENG-03B | Source |
| AQ-13 | Core words have several meanings. See the glossary in [ARCHITECTURE.md](ARCHITECTURE.md). | Never rename stored kinds. Rename local helpers when their file is touched. | ENG-03 | Source |
| AQ-14 | Areas import each other's forms, and `career.css` is really the shared record style. There are no import cycles, and `src` never imports `web`. | Move shared styles and form helpers to `web/ui/` before a second area moves. | ENG-03B | Measured |
| AQ-15 | Planner entries have no length limits, unlike records. A 1 MB title was accepted. | Reuse the record limits after checking saved entries. | ENG-04 | Measured |
| AQ-16 | The server connects and listens on import, so tests retype its base tables. No test uses PostgreSQL. | Export the base schema first, then an app factory, then an optional PostgreSQL run. | ENG-02A, ENG-04 | Source |
| AQ-17 | Nothing checks the sample demo script. It broke when `/tick` changed. | Start it in the standard suite and read both accounts. | ENG-02A | Source |
| AQ-18 | A failing test in a subfolder is skipped and the command still passes. | Discover by suffix, for example `tests/**/*.test.ts`. | ENG-02A | Measured |
| AQ-19 | Schema changes run on every start without a version or a transaction. | Ordered steps with a stored version. Refuse to start on a newer one. | ENG-04, before real data | Source |

### Low

| ID | Finding | Action | Milestone | Status |
| --- | --- | --- | --- | --- |
| AQ-20 | Malformed JSON returns 500 instead of 400. | Guard parsing. | ENG-04 | Measured |
| AQ-21 | Sign-in attempts are limited per name only. Acceptable on a private network. | Add a global limit on `/join` before any public exposure. | 07 | Source |
| AQ-22 | `/share` accepts portions for people outside the household. Screens ignore them. | Check against members. | ENG-04 | Measured |
| AQ-23 | No compression, health check or graceful stop. | Compress in the proxy, not the app. Add the other two. | 08 | Source |
| AQ-24 | Three stricter compiler flags together report two errors. `noUncheckedIndexedAccess` reports 330. | Turn on the three. Consider the last for `src` only. | ENG-02A | Measured |
| AQ-25 | Record types and validators are separate and differ for `meal.origin`. | Test a full sample of each kind and fix the type. | ENG-04 | Source |
| AQ-26 | Comments are missing at the save order rule, the `/read` order and the `metrics` tuple. | Add them with the extraction. Name the tuple fields. | ENG-03 | Source |
| AQ-27 | Browser scenarios use the real clock. | Fix the clock. | ENG-05 | Source |
| AQ-28 | Standards were missing for errors, contracts, growth, schema and test evidence. | Added to [ENGINEERING.md](ENGINEERING.md) in ENG-02. | Done | Source |

No finding in these areas: every query is limited to the signed-in owner or their household, SQL values are parameterized, session tokens are stored hashed, and state changes require the exact origin.

## Documents that need correcting

Found in the review, not changed in ENG-02. The README says the JSON export holds only the planner. It also holds records and the household. [NAS.md](NAS.md) says a full read loads all entries. It also loaded every record and all shared history until ENG-07, and its target of 100 ms for the 95th percentile held only for a nearly empty account.

## Evidence for the final design guide

| Topic | Requirement and choice | Cost and evidence |
| --- | --- | --- |
| Saves in one SQL statement | Never apply half a change. Each write checks the account revision and applies everything or nothing (`src/planner.ts`, `src/records.ts`). | Simple and atomic. Any change conflicts with any other in the same account (F13). |
| Two counters for a household | Shopping must not conflict with planning, so plan and ticks count separately (`src/household.ts`). | The client has to combine two versions. See the grocery case study. |
| Load everything | A simple client with instant search was right for a first release. | The limit was measured (AQ-01), and ENG-07 replaced it with a bounded load, without a new service. |
| Dated copies | Editing a recipe or routine must not change the past. | More storage. Links by date need care, as F1 and the moved meal fix show. |
| A move proven by its output | Show that a refactor changes nothing. Compare the build before and after. | Byte-identical output is stronger evidence than passing tests. It works for moves only. |
| Contract drift | `/tick` gained two fields and the untyped demo script failed. | A type map and a smoke test would each have caught it (AQ-09, AQ-17). |
| Fault injection | Ending idle database connections stopped the app. | One missing listener, invisible in every test (AQ-04). |

The review did not cover the NAS, Docker, Node 24, PostgreSQL 17, backup and restore, the proxy, dependency vulnerabilities or slow disks.
