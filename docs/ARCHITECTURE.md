# Deeksha architecture

ENG-01 audit of `5fcb286`, updated in ENG-02. The first two sections describe the implementation. The migration plan describes future work. The 04B grocery fix passed independent review at `051cad9`. ENG-02 moved Progress to [web/features/progress](../web/features/progress/Progress.tsx) as a pilot and added the [independent review](#independent-review).

## How a change reaches storage

```mermaid
flowchart TD
  Screen[React feature] --> App[App in web/app]
  App -->|JSON over HTTP| Server[Request handler in src/app.ts]
  Server -->|session owner| Planner["/save · planner.ts"]
  Server -->|session owner| Records["/track · records.ts"]
  Server -->|membership| Household["/home, /share, /tick · household.ts"]
  Server -->|session owner| Media["/media · media.ts"]
  Media --> DB
  Planner --> DB[(PostgreSQL)]
  Records --> DB
  Household --> DB
  Server -->|/read| App
  App -->|records and actions| Screen
```

The browser gets its initial state through [the server](../src/app.ts). The React app also owns navigation, drafts, requests and conflict recovery. [The account hook](../web/app/useAccount.ts) supplies features with private records, household state and actions. `/import` adds jobs under the same account revision as `/save` and `/track`. `/join`, `/login`, `/logout` and `/classify` are handled in the server itself. Progress computes reports locally from that state. It does not maintain another database of totals.

| Change | Authority | What must survive extraction |
| --- | --- | --- |
| Edit a block or save a private log | [Planner](../src/planner.ts) and [records](../src/records.ts) share the account revision. | A stale save cannot partly apply. Linked records belong to the same owner. |
| Edit a shared meal | [Household membership and plan revision](../src/household.ts) control writes. | Compare against the dish at editor open. Preserve the draft and show a conflict before replacement. |
| Check a grocery line | The server orders taps per page and line. The household tick counter tracks changes independently of meal edits. | Keep pending taps separate from confirmed state. Test delayed requests and delayed replies separately. |
| Log a portion | A private food record points to the shared dish. | Moving the dish leaves the log on its original date. Match shared logs by dish and day. |

### Interview case study — grocery synchronization

A checks milk. The server commits the change, but the reply is delayed. B sees the update and unchecks milk. A polls and receives B's newer state before A's reply arrives. The old client wrote A's pending choice over the received value while retaining the newer counter. Subsequent polls correctly reported no change, leaving the screen stale.

Ordering incoming writes alone cannot fix that sequence. The fix in [withPendingTicks](../web/features/household/pendingTicks.ts) keeps the server snapshot separate from the displayed projection. Once the snapshot includes A's acknowledged write, it can also include later changes and must take precedence over that tap. A newer pending choice must still be visible. See [household tests](../tests/household.test.ts) and [browser regression](../tests/main.test.ts). In the two-account Edge replay both clients agreed with the server after the delayed reply and a further poll without another write.

## Evidence and priorities

Measured with the TypeScript compiler API at the audit commit. Spans below are end line minus start line. They identify places to inspect, not acceptance thresholds.

| Location | Observation | First safe boundary |
| --- | --- | --- |
| [tests/main.test.ts](../tests/main.test.ts) | One callback spans 2,833 lines. Browser scenarios run inside an environment check. | Inventory scenarios and their setup. Prove a household test runs alone with two fresh accounts. |
| [web/main.tsx](../web/main.tsx) | App spans 1,014 lines. The file contains 12 explicit uses of `any`. | Separate typed requests from state transitions. Keep one owner for account and household revisions. |
| [Progress.tsx](../web/features/progress/Progress.tsx) | Progress spans 774 lines across four views. | Extract the four views with typed inputs. Keep the selected week and measure in their common parent. |
| [web/Food.tsx](../web/features/food/Food.tsx) | Food spans 523 lines. Day, shared planning and logging depend on common state. | Keep the selected day and week stable across tab changes. Separate presentation from meal actions. |
| `trackTypes.ts`, now [src/contracts](../src/contracts/records.ts) | 1,028 lines of record definitions and runtime rules used on both sides. | Migrate one domain's types and validators together. Preserve existing JSON and parent rules. |
| [src/server.ts](../src/server.ts) | The HTTP callback spans 307 lines. | Keep origin, session and size checks centralized. Extract route handlers behind those checks. |

Some long files hold data. [Move definitions](../web/features/exercises/moves.ts) already explain their coordinate system. Splitting that catalog solely to reduce line count would add churn to deferred work.

## Proposed module boundaries

Keep the current single application and database. Smaller modules let us test decisions separately while retaining the existing deployment, transaction boundaries and resource limits.

Built in ENG-03. A feature imports only from features further down this list, and nothing imports in a circle: agenda and week, then career, progress and health, then food, then household, then nutrition, then exercises, learn and planner.

| Destination | Owns | Dependency rule |
| --- | --- | --- |
| `web/app/` | Startup, navigation, session and request coordination | Composes features and supplies typed actions. Features do not import the app. |
| `web/features/<area>/` | Views, forms, state and calculations for a workflow | Import another area's calculations, types and the components it shares on purpose. Keep the rest and its state private. Several files import another area's forms today (AQ-14). |
| `web/shared/` | Dates, records and small rules that several areas use | No feature or app imports. |
| `web/ui/` | Existing shared presentation and Ember tokens | Keep generic controls independent of feature state. Move domain-aware components to their owner. |
| `src/contracts/` | Browser-safe data shapes and validation | No React, Node, database or environment imports. Keep inside `src` so the runtime image includes them. |
| `src/*.ts` | Domain operations, access rules and persistence | `app.ts` checks origin, session and size and passes the owner on. `records.ts`, `household.ts`, `media.ts` and `accounts.ts` own their statements and answers. `server.ts` only starts things. Never import browser code. |
| `tests/` | Unit, integration and browser suites with shared synthetic fixtures | Change test discovery before moving test files below the current top level. |

Nutrition owns ingredient scaling and totals. Household owns portions, shared planning and shopping. Progress owns comparisons. Today it recalculates from raw records, so its rehab rule differs from Health (F10). It should use one named rule from the owning area. Extract shared logic only when its consumers agree on the same semantics. For example, a missing amount and a recorded zero must stay distinct.

## Migration constraints

1. Progress was the small, reversible pilot. Move files and fix imports in a separate commit from component extraction. Verify lazy loading, direct test imports and CSS order. Continue one feature at a time.
2. Keep the browser and Node entry points stable. Node runs TypeScript directly. Check relative imports with extensions in Node-loaded files, including scripts and tests. The [Dockerfile](../Dockerfile) copies `src` and built web assets into the runtime image.
3. Preserve the [Compose](../compose.yaml) ceilings of 0.50 CPU per service, 256 MiB for the app and 384 MiB for PostgreSQL. No additional services or polling. Local build success does not validate NAS memory use.
4. Tests are found by name, `tests/**/*.test.ts`, on every platform. Fixtures and helpers never end in `.test.ts`. Compare named scenarios, since splitting one test changes the count.
5. Keep behavior, persisted data and wire formats stable. If a move fails its checks, revert the isolated move and diagnose it before moving the next feature.

### What the Progress pilot showed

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

A one-item save took about 3 ms. Load current data and a recent window, and keep what needs older rows: recall schedules, the last session, the FTP in force. Measured with Node 22 and PostgreSQL 16 on a faster machine than the NAS. ENG-07. Same issue as F20.

**AQ-02 Interface tests are one browser callback.** `tests/main.test.ts:317-2910` runs only with `BROWSER_TEST`. No standard test loads a `.tsx` file. The standard suite does not reach the cycling, sleep, learning, career, strength, rehab, focus and creative calculations in `progressMetrics.ts`. An early failure hides every later scenario. Add plain-input tests for every measure and one standalone Progress scenario before splitting the component. ENG-02A. Measured.

**AQ-03 Planner renders every dated entry.** Same issue as F7. FIX-02. Measured.

### Medium

| ID | Finding and evidence | Action | Milestone | Status |
| --- | --- | --- | --- | --- |
| AQ-04 | A dropped idle database connection stops the app. The pool in `src/server.ts:45` has no `error` listener. | Add a listener that logs. | ENG-02B | Measured |
| AQ-05 | Server exceptions become a bare 500 and are never logged (`src/server.ts:374`). | Log time, path, status and error code. Never bodies, names or cookies. | ENG-02B | Source |
| AQ-06 | After a failed grocery tap, the full read can replace a newer save on screen (`web/main.tsx:414`). The regular refresh guards against this. Storage stays correct. | Apply a snapshot only if no revision in it is older. One tested function for all callers. | ENG-02B | Source |
| AQ-07 | A server failure on load looks like being signed out, and an expired session has no way back. See F18. | Errors that carry their status. | ENG-03B, FIX-04 | Measured |
| AQ-08 | `App` owns account, planner, records, household, navigation, drafts and requests. State is rebuilt from values captured at render, safe only while one `busy` flag blocks everything else. Conflicts are recognized by their message text. | Extract typed requests, then pure state transitions, then a session hook. Keep one owner for revisions and add no state library. | ENG-03B | Source |
| AQ-09 | Requests and responses are untyped (`web/main.tsx:47`, `src/home.ts:78`). There are 24 uses of `any` in application code, 12 of them in `main.tsx`. | One types-only map from path to request and response, shared by server, client, tests and the demo script. | ENG-03B | Measured |
| AQ-10 | Any household change sends all shared history to the partner: 1.2 MB after one year, 3.6 MB after three. | Send a window of weeks plus templates. | ENG-07 | Measured |
| AQ-11 | Three definitions of a completed rehab session. See F10. | Name each rule and keep them together. | FIX-01 | Measured |
| AQ-12 | Day shifts, week starts, the IST offset, pound conversion and the 5 MB limit are each written more than once. They agree today. | One browser-safe `dates.ts` and one conversion to kilograms. | ENG-03B | Source |
| AQ-13 | Core words have several meanings. See the glossary below. | Never rename stored kinds. Rename local helpers when their file is touched. | ENG-03 | Source |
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

## Glossary

Stored names stay. This maps them to what people see.

| Word | Meanings |
| --- | --- |
| Goal | A planner entry of kind `goal`, a training goal (`goal` record), a Progress goal (`milestone` record) |
| Progress | The screen, and the record of one logged exercise step (`progress`) |
| Plan | The dated copy of a routine on a block (`plan`). A planned meal is `meal` when private and `dish` when shared. |
| Template | A day of blocks in the planner, or a day or week of shared meals |
| `logsOf` | Recall logs in `Recall.tsx`, food logs in `nutrition.ts` |

## Documents that need correcting

Found in the review, not changed in ENG-02. The README says the JSON export holds only the planner. It also holds records and the household. [NAS.md](NAS.md) says a full read loads all entries. It also loads every record and all shared history, and its target of 100 ms for the 95th percentile held only for a nearly empty account.

## Evidence for the final design guide

| Topic | Requirement and choice | Cost and evidence |
| --- | --- | --- |
| Saves in one SQL statement | Never apply half a change. Each write checks the account revision and applies everything or nothing (`src/planner.ts`, `src/records.ts`). | Simple and atomic. Any change conflicts with any other in the same account (F13). |
| Two counters for a household | Shopping must not conflict with planning, so plan and ticks count separately (`src/household.ts`). | The client has to combine two versions. See the grocery case study. |
| Load everything | A simple client with instant search was right for a first release. | The limit is now measured (AQ-01). A bounded load is the next step, not a new service. |
| Dated copies | Editing a recipe or routine must not change the past. | More storage. Links by date need care, as F1 and the moved meal fix show. |
| A move proven by its output | Show that a refactor changes nothing. Compare the build before and after. | Byte-identical output is stronger evidence than passing tests. It works for moves only. |
| Contract drift | `/tick` gained two fields and the untyped demo script failed. | A type map and a smoke test would each have caught it (AQ-09, AQ-17). |
| Fault injection | Ending idle database connections stopped the app. | One missing listener, invisible in every test (AQ-04). |

The review did not cover the NAS, Docker, Node 24, PostgreSQL 17, backup and restore, the proxy, dependency vulnerabilities or slow disks.
