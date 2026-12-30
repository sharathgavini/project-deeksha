# Audit status

The working record for the 34 functional and 28 technical findings. The findings themselves, with their evidence, stay in [FUNCTIONAL_AUDIT.md](FUNCTIONAL_AUDIT.md) (F) and [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) (AQ).

## Technical findings

| ID | Severity | Finding | Status | Resolution and evidence | Commit | Remaining |
| --- | --- | --- | --- | --- | --- | --- |
| AQ-01 | High | Whole history on every load | Resolved locally | The page starts with eight weeks and what is in use, and asks for the rest ([ARCHITECTURE.md](ARCHITECTURE.md)). With five years of data and the Compose limits a start takes 0.1 s instead of 2.7 s, and PostgreSQL is no longer killed ([SYSTEM_DESIGN.md](SYSTEM_DESIGN.md)). | ENG-07 | Measured in Docker with PostgreSQL 17, not on the NAS. Topics still all come at the start. |
| AQ-02 | High | Interface tests are one browser callback | Resolved | 42 browser scenarios in 15 files, each with its own account and browser context. [TESTING.md](TESTING.md) maps the old test to them. | ENG-02A, ENG-05 | None |
| AQ-03 | High | Planner renders every dated entry | Resolved | Planner shows seven days from the chosen one, 49 rows instead of 519 with five years of data. `tests/e2e/history.test.ts`. | FIX-02 | None |
| AQ-04 | Medium | A dropped idle database connection stops the app | Resolved | `src/database.ts` listens and logs. `tests/integration/server.test.ts` drops a connection to a small stand-in for PostgreSQL and asks again. | ENG-04 | Not seen on a real NAS database. |
| AQ-05 | Medium | Server exceptions become a bare 500 and are never logged (`src/server.ts:374`) | Resolved | `src/log.ts` writes time, method, path, status, code and our own source line. A test proves that no message text gets through. | ENG-04 | None |
| AQ-06 | Medium | After a failed grocery tap, the full read can replace a newer save on screen (`web/main.tsx:414`) | Resolved | `readSettled` and `afterRead` in `web/app/accountState.ts`. Tests in `tests/unit/app.test.ts` cover a slow read, another household and a change during the read. | ENG-03 | None |
| AQ-07 | Medium | A server failure on load looks like being signed out, and an expired session has no way back | Partly resolved | Requests throw a `RequestError` with its status, and conflicts are no longer found by their text. | ENG-03 | The screens still treat every failed first read as signed out (F18). |
| AQ-08 | Medium | `App` owns account, planner, records, household, navigation, drafts and requests | Resolved | `useAccount.ts` owns the account and revisions, `accountState.ts` holds the transitions, `Workspace.tsx` the navigation. No state library. | ENG-03 | None |
| AQ-09 | Medium | Requests and responses are untyped (`web/main.tsx:47`, `home.ts:78`) | Resolved | `src/contracts/api.ts` types every request and answer for the app, the server and the test helpers. `any` is left in `Check`, on purpose, and for the caught error in two forms. | ENG-04, ENG-05 | None |
| AQ-10 | Medium | Any household change sends all shared history to the partner: 1.2 MB after one year, 3.6 MB after three | Resolved | The answer holds templates and meals from two weeks back on. Earlier weeks are asked for. 0.19 MB instead of 4.65 MB after five years. | ENG-07 | None |
| AQ-11 | Medium | Three definitions of a completed rehab session | Resolved | Progress and Goals use `rehabSessions`. Health counts exercises and says so. | FIX-03 | None |
| AQ-12 | Medium | Day shifts, week starts, the IST offset, pound conversion and the 5 MB limit are each written more than once | Resolved | `web/shared/dates.ts`, `kilograms` in `health/sessions.ts`, `src/contracts/media.ts`. | ENG-03 | Test fixtures keep a day shift of their own. |
| AQ-13 | Medium | Core words have several meanings | Partly resolved | Local helpers renamed where files moved. Stored kinds unchanged. | ENG-03 | The glossary stays the reference. |
| AQ-14 | Medium | Areas import each other's forms, and `career.css` is really the shared record style | Resolved | `web/ui/records.css`, `RecordForm.tsx` and `recordForms.tsx` are shared. No circular imports between files or areas. | ENG-03 | None |
| AQ-15 | Medium | Planner entries have no length limits, unlike records | Open |  |  | Refuses entries accepted today. Needs a check of saved entries first. |
| AQ-16 | Medium | The server connects and listens on import, so tests retype its base tables | Resolved | `createApp` in `src/app.ts` takes a database and settings. Only `src/server.ts` starts anything. | ENG-04 | No test uses PostgreSQL. |
| AQ-17 | Medium | Nothing checks the sample demo script | Resolved | `tests/integration/demo.test.ts` starts the sample demo and signs in both accounts. | ENG-02A | None |
| AQ-18 | Medium | A failing test in a subfolder is skipped and the command still passes | Resolved | `tests/**/*.test.ts`. A temporary failing nested test made the command fail. `tests/unit/discovery.test.ts` guards the naming. | ENG-02A | None |
| AQ-19 | Medium | Schema changes run on every start without a version or a transaction | Resolved | `schema_version` and `updateSchema` in `src/schema.ts`. `tests/integration/schema.test.ts`, also on PostgreSQL 17. | FIX-04 | The first start of a new step locks out an older image that knows versions |
| AQ-20 | Low | Malformed JSON returns 500 instead of 400 | Resolved | Malformed JSON gives 400. A body that is not an object counts as empty. | ENG-04 | None |
| AQ-21 | Low | Sign-in attempts are limited per name only | Open |  |  | 07 |
| AQ-22 | Low | `/share` accepts portions for people outside the household | Open |  |  | Refuses requests accepted today. Owner decides. |
| AQ-23 | Low | No compression, health check or graceful stop | Partly resolved | The server finishes what is running when it is stopped, in 0.3 s instead of being ended after 10 s. `tests/integration/server.test.ts`. | Readiness | Compression is left to the proxy ([PRIVATE_LAUNCH.md](PRIVATE_LAUNCH.md)). Health check: 08 |
| AQ-24 | Low | Three stricter compiler flags together report two errors | Resolved | `noUnusedLocals`, `noImplicitReturns` and `noFallthroughCasesInSwitch` are on. `noUncheckedIndexedAccess` stays off (330 errors). | ENG-02A | None |
| AQ-25 | Low | Record types and validators are separate and differ for `meal.origin` | Resolved | A field without a check no longer compiles. `tests/unit/records.test.ts` sends one record of every kind with every field filled. | ENG-04, ENG-05 | None |
| AQ-26 | Low | Comments are missing at the save order rule, the `/read` order and the `metrics` tuple | Resolved | `metrics` has named fields. The save rule is in `useAccount.ts` and the `/read` order in `src/app.ts`. | ENG-04 | None |
| AQ-27 | Low | Browser scenarios use the real clock | Resolved | `openApp` fixes the clock of every page. `TEST_DAY` tries another day. | ENG-05 | The server keeps its own clock, for sessions and invitations. |
| AQ-28 | Low | Standards were missing for errors, contracts, growth, schema and test evidence | Resolved | Added to ENGINEERING.md in ENG-02. | ENG-02 | None |

## Functional backlog

In priority order. The owner decides when these start. FIX-01 resolved F1 and F6, ENG-07 F20 and FIX-02 F2, F3, F4, F7 and F8. The last two milestones wait for the review by Codex. FIX-03 and FIX-04 were built on 28 December 2026 with the approval of the owner, together with F10, F27, AQ-19 and the three animation findings of 02A, and were reviewed by someone who did not write them. Order follows severity, then the proposed milestone.

| ID | Severity | Finding | Type | Proposed milestone | Status |
| --- | --- | --- | --- | --- | --- |
| F1 | High | Unticking and reticking a step moves its history to today | Confirmed defect | FIX-01 | Resolved 27 December 2026. `logDay` in `web/features/agenda/steps.ts`. Tests: `tests/unit/stepLogs.test.ts`, `tests/e2e/exerciseHistory.test.ts`. Dates that were moved before the fix stay as they are, since the old date was not kept. |
| F2 | High | An undated Planner entry disappears from every list | Confirmed defect | FIX-02 | Resolved 27 December 2026. Planner lists it under Unscheduled. `unscheduled` in `web/features/planner/removal.ts`. Entries hidden before show again. Tests: `tests/unit/removal.test.ts`, `tests/e2e/removal.test.ts`. |
| F3 | High | Entries cannot be archived, deleted or restored | Missing requirement | FIX-02 | Resolved 27 December 2026. `entries.removed` holds the day of removal. Nothing is deleted. Tests: `tests/e2e/removal.test.ts`, `tests/integration/history.test.ts`, `tests/integration/planner.test.ts`. |
| F6 | High | Replacing a block's plan removes its logged work from Progress but not from Health | Confirmed defect | FIX-01 | Resolved 27 December 2026. `sessionsOf` in `web/features/health/sessions.ts`. Tests: `tests/unit/replacedPlans.test.ts`, `tests/e2e/exerciseHistory.test.ts`. Existing replaced plans count again without a change to the data. The form compared with the replaced plan of the same session (52ce62a); `lastSession` now groups sessions as Health does. |
| F7 | High | Planner renders every dated entry ever made, oldest first | Confirmed defect | FIX-02 | Resolved 27 December 2026. Seven days from the chosen one, a week back or forward at a time. Search still covers all years. Tests: `tests/e2e/history.test.ts`, `tests/unit/olderRows.test.ts`. |
| F8 | High | Unfinished items from earlier days are not shown | Missing requirement | FIX-02 | Resolved 27 December 2026. Unfinished from earlier, in Today and Planner. Nothing moves by itself. Tests: `tests/unit/removal.test.ts`, `tests/e2e/removal.test.ts`. |
| F9 | High | Closing a drawer or navigating away discards typed work without warning | Confirmed defect | FIX-04, after ENG-03B | Resolved 28 December 2026. `web/ui/unsaved.ts`. Asks before a changed form closes or another area opens. Tests: `tests/e2e/unsaved.test.ts`. Not covered: pasted jobs, the People form, and capture text or week drafts when the page itself closes. |
| F20 | High | Every load and conflict reads the whole history | Confirmed defect | ENG-07 | Resolved 27 December 2026, NAS not measured |
| F4 | Medium | Today does not mean today: it keeps an old date, including across midnight | Confirmed defect | FIX-02 | Resolved 27 December 2026. `web/app/useToday.ts`. Tests: `tests/e2e/removal.test.ts`. |
| F5 | Medium | Editing a goal rewrites how past weeks are judged; archived goals cannot be recovered | Confirmed defect | Restore: FIX-03. Dated goals: 06 | Partly resolved 28 December 2026: archived goals can be restored. Dated goals stay with 06. |
| F10 | Medium | Progress shows 100% rehab when most prescribed sessions were skipped or missed | Confirmed defect | FIX-01, after the owner defines the rule | Resolved 28 December 2026. Sessions done out of sessions due, as the owner decided. `rehabSessions` in `web/features/health/sessions.ts`. Tests: `tests/unit/progress/`. |
| F11 | Medium | A finished interview awaiting a result stays 'Next up' | Confirmed defect | FIX-03 | Resolved 28 December 2026. `web/features/agenda/nextUp.ts`, and the outcome Awaiting result. Tests: `tests/unit/nextUp.test.ts`. |
| F12 | Medium | Archiving the only application hides an active job | Confirmed defect | FIX-03 | Resolved 28 December 2026. Tests: `tests/e2e/dailyFixes.test.ts`. |
| F13 | Medium | Private data never refreshes, so the first action on a second device fails | Confirmed defect | FIX-04, after ENG-03B | Resolved 28 December 2026. The revision is checked on coming back to the page, and a tick is tried once more after a conflict when its entry is unchanged. Tests: `tests/e2e/refresh.test.ts`. |
| F14 | Medium | A second tick made while the first is saving is silently ignored | Confirmed defect | FIX-04, after ENG-03B | Resolved 28 December 2026. Ticks are queued in `web/app/useTicks.ts`. Same tests. |
| F15 | Medium | An already planned day cannot be switched to another template such as Sick | Missing requirement | Skip in the block drawer: FIX-03. Template switch: later 02B refinement | Partly resolved 28 December 2026: Skip and Undo skip in the block drawer. The template switch stays with 02B. |
| F16 | Medium | Either person can change or move a past shared meal, altering the other's history | Missing requirement | Later 04B refinement | Open |
| F17 | Medium | Recall ends for good after day 30, or after one late recall | Missing requirement | Later Learn refinement | Built locally, browser validation pending. See Learn in SYSTEM_DESIGN.md |
| F18 | Medium | An expired session loses a form in progress | Confirmed defect | FIX-04, after ENG-03B | Resolved 28 December 2026. `web/app/Expired.tsx` signs in over the page. A failed load offers Retry. Tests: `tests/e2e/session.test.ts`. |
| F19 | Medium | Export cannot be restored and is not complete | Planned functionality | 06 | Open |
| F21 | Medium | No view beyond eight weeks | Missing requirement | Date jump: later Progress refinement. Aggregates: 06 | Open |
| F22 | Medium | Search covers entry titles and notes only and is hidden on most screens | Planned functionality | 05 | Open |
| F23 | Medium | No weekly, monthly or yearly recurrence for ordinary tasks | Missing requirement | Needs a scope decision; 05 covers maintenance by time | Open |
| F24 | Medium | Follow-up dates are never surfaced outside Career | Missing requirement | FIX-03 | Resolved 28 December 2026. A row on Today. Tests: `tests/unit/followUps.test.ts`, `tests/e2e/dailyFixes.test.ts`. |
| F25 | Low | A completed Gym or Cycling block still reads 'Not logged' in Health | Optional improvement | 04 follow-up | Open |
| F26 | Low | Changing the check-in date clears typed values | Confirmed defect | FIX-03 | Resolved 28 December 2026. With F9. |
| F27 | Low | A Minimum day is only 'complete' when every block is done | Confirmed defect | FIX-03, after the owner confirms the definition | Resolved 28 December 2026. Every block done or skipped, as the owner decided. A second review found that moved blocks were left out, which is fixed too. Tests: `tests/unit/minimumDay.test.ts`. |
| F28 | Low | Today does not pick up the partner's meal changes | Confirmed defect | FIX-04, with F13 | Resolved 28 December 2026. With F13. |
| F29 | Low | No password change, session list or account removal | Planned functionality | 07 | Open |
| F30 | Low | A capture cannot become a topic, recipe or job | Missing requirement | 05 | Open |
| F31 | Low | A saved attempt or recall cannot be corrected | Missing requirement | Later Learn refinement, with F17 | Built locally, browser validation pending. See Learn in SYSTEM_DESIGN.md |
| F32 | Low | A routine cannot be detached and a ride target cannot be removed | Missing requirement | Later 02A refinement, with F6 | Open |
| F33 | Low | A daily check-in cannot be archived | Missing requirement | 04C | Open |
| F34 | Low | No undo for a whole confirmed week and no bulk changes | Optional improvement | Later 02B refinement, with F3 | Open |

## Review of ENG-07 and FIX-02, 27 December 2026

Found by reviewers who had not written the code. Each fix has a test that failed before it.

| Milestone | Severity | Finding | Result |
| --- | --- | --- | --- |
| ENG-07 | High | A shared meal from more than eight weeks ago offered Log as eaten although it was logged | Fixed (c383072) |
| ENG-07 | Medium | An export of 200 notes of 1.5 MB ended the server, out of memory | Fixed (232c6cf). Long rows are read one at a time |
| ENG-07 | Medium | A refused export and a failed search said nothing, or "No matching entries." | Fixed (b756116) |
| ENG-07 | Low | A forged cursor gave 500 instead of 400. Older dishes looked complete while loading | Fixed (086aaee, b756116) |
| ENG-07 | High | Right after a restore, before PostgreSQL has statistics, each start took 3.5 s with five years of data | Fixed. The server runs `ANALYZE` when it starts. Found with the real image and PostgreSQL 17 |
| FIX-02 | High | Undo of a stopped routine put the whole template back, over newer changes | Fixed. Undo switches on only what it had switched off |
| FIX-02 | High | When every older entry was removed, Health, Progress and "last time" no longer asked for older sets | Fixed. The start also says whether older logs exist |
| FIX-02 | Medium | After a removal, Undo or Restore the keyboard lost its place | Fixed |
| FIX-02 | Medium | A routine block without a day left Unscheduled after a reload | Fixed |
| FIX-02 | Low | Removed entries were ordered by their own day, and a screen reader might not announce Undo | Fixed. The announcement was not tried with a real screen reader |

Left as they are, for the owner to decide:

- A done entry without a day stays under Unscheduled until a reload. After that only search finds it.
- Copying a week from before a routine was stopped plans its blocks again, since copying is a request to do so.

## Private daily use readiness, 27 December 2026

A second round by five reviewers and testers, each with an area of their own, on the version that Codex had tested on Windows (b3b4e81). Each fix has a test that failed before it.

| Area | Severity | Finding | Result |
| --- | --- | --- | --- |
| Forms | High | When the answer to a save was lost, saving again made a second record: 500 ml became 1,000 ml | Fixed. A form keeps the IDs of what it makes. `tests/e2e/lostAnswer.test.ts` |
| FIX-02 | Medium | A late answer closed a form that was opened meanwhile, with what was typed in it | Fixed. `tests/e2e/removal.test.ts` |
| FIX-02 | Medium | A drawer with a half-filled form closed when its block was removed on another device | Fixed. `tests/e2e/removal.test.ts` |
| FIX-02 | Low | The order of removed entries without a time differed from the server. A week of removed blocks was offered to copy | Fixed |
| ENG-07 | Medium | An export of texts in Indian scripts could stop for a minute and end early | Fixed. It is sent as bytes. `tests/integration/export.test.ts` |
| ENG-07 | Low | Two exports of long notes in such scripts at once ran out of memory. A page opened many more compressible notes than it could hold. One exercise was slow to look up without statistics | Fixed |
| Deployment | Medium | An `ORIGIN` with a slash or capitals started normally and refused every sign-in | Fixed. The server does not start and says why |
| Deployment | High | The guide said that a new folder is a new installation. The volume is the same | Corrected in [PRIVATE_LAUNCH.md](PRIVATE_LAUNCH.md) |
| Household | Medium | When both left at the same moment, the plan had nobody left who could open it | Fixed. The second one is refused. `tests/integration/concurrency.test.ts` on PostgreSQL 17 |
| Household | Medium | Two ticks at the same moment on lines last ticked over a day ago could lock each other, and one failed | Fixed. Same file |
| Household | Low | A meal shared on one device while the other joined a household stayed behind | Fixed. Same file |
| Integration | High | The first fix for lost answers let the next quick capture replace the one before, if its answer had been lost | Fixed. Found by the last reviewer, before any release. `tests/e2e/lostAnswer.test.ts` |
| Integration | Medium | A late answer still closed other drawers than the entry editor | Fixed. Same file |
| Runbook | Medium | Going back past a data move started the new version on the restored data | Corrected in Part C |

### Private launch review follow-up

- **Household, medium, fixed.** A rejected join incremented the caller's revision three times. Rejected joins now preserve both households. Reciprocal joins deadlocked on PostgreSQL 17 before the fix. Both requests now lock households in ascending ID order. See `tests/integration/household.test.ts`.
- **Test contracts, low, fixed.** Concurrency and isolation helpers infer successful responses from the route in `Api`.
- **R1, medium, fixed.** A stalled request kept all saves busy. JSON requests now time out after 30 seconds and media after 90. A timed-out submission does not close the form or retry automatically. The server might already have committed. See `tests/e2e/lostAnswer.test.ts` and `tests/unit/api.test.ts`. R9 still applies.

**For later approval.** Found and not changed:

| ID | Severity | Finding |
| --- | --- | --- |
| R2 | Low | Fixed 28 December 2026. A name with a space, or an entry title of spaces only, is refused without saying why |
| R3 | Low | Fixed 28 December 2026. Next up can show a block whose time has long passed (with F11) |
| R4 | Low | A rehab block with logs that loses its date drops out of rehab figures until it has a date again |
| R5 | Low | Stopping a routine from a future block also leaves it out of days before that block that are not planned yet |
| R6 | Low | Fixed 28 December 2026. Earlier entries in Planner ignores interviews, which only matters when one is older than every entry |
| R7 | Low | Fixed 28 December 2026. On a phone the search icon of Planner takes a line of its own |
| R8 | Low | Searching through 120 notes of 1.9 MB takes 6 s |
| R9 | Low | After a lost answer a second record is still made by: Log again a third time, a form closed and opened again, a night whose date is changed before saving again |
| R10 | Low | After a lost answer, Attach routine becomes Replace plan, and a planned meal whose recipe is changed before saving again keeps the old link |
| R11 | Low | Fixed 28 December 2026. A failure that arrives late shows in whichever form is open |
| R12 | Low | Fixed 28 December 2026. A block removed elsewhere can still be marked or edited in its open drawer. It stays removed, and the drawer has no Restore |
| R13 | Low | A browser that keeps sending while the server stops can hold it until Docker ends it after ten seconds |
| R14 | Low | Right after an import into a running server one exercise takes 0.5 s to look up on PostgreSQL 17, until it has statistics. A start of the app makes them |
| R15 | Low | Ticks still waiting when the session ends go back and have to be made again. The page says so |
| R16 | Low | A second tick of an entry while the first is still being saved from a form can be refused with a message |
| R17 | Low | A form closed while its save is running does not ask, and its text is lost if that save then fails |
| R18 | Low | Moving a value from one field to another in a form is not seen as a change, so closing it does not ask |
| R19 | Low | Closing or reloading the page while ticks wait on a slow connection loses the waiting ones without a warning |

**Known findings that matter most for daily use.** None prevents it. F29: a lost password needs the owner, with a tested way in the runbook. F9 and F18: typed text can be lost, saved rows cannot. F10: read rehab in Health, not in Progress. F5: do not edit a goal to change its past. F19: the export is not a backup.

## Found while refactoring

Existing defects noticed during the engineering milestones. Recorded, not fixed.

None. Two test weaknesses from before the split were noted and fixed in ENG-05: the width check could not see inside an open drawer, and the server kept running when no browser could start.

## Private launch review through 7545856, 28 December 2026

Hold real data. Launch-focused review of ENG-07, FIX-02, subsequent fixes, phone use, certificate handoff and 05A. No application changes. Temporary probes used synthetic records. Add permanent regressions before fixing.

### Standards

- L1 High, owner isolation (ENGINEERING.md line 54). web/app/historyState.ts:368 compares only revisions. A synthetic readPages call with two account IDs at revision 4 returned both records under the first ID. During startup web/app/useAccount.ts:83 sets the account header only after all pages arrive. Reject changed owners before combining pages. The probe tested the merge, not an actual session change.
- L2 High, same rule, code inspection. web/app/useAccount.ts:323 checks history before web/shared/download.ts:16 starts a separate download. src/app.ts:138 and src/export.ts:109 use the current cookie alone. A different sign-in in the same browser between requests can download the wrong account. Verify the expected account on the download itself and still authorize from the session.
- L3 Growth (ENGINEERING.md line 43). src/selections.ts loads all Create history including scripts. Add one- and three-year estimates and include these records in tests/fixtures/years.ts. Earlier measurements exclude them.
- Historical contract split between 634d402 and its consumers was corrected. Possible cleanup only: duplicate household date window in src/household.ts and web/app/useAccount.ts, partial validRefs guard in src/contracts/history.ts followed by separate validation in src/rows.ts.

### Spec

- L4 High, 05A. Delay /track, save idea A and type B. When A succeeds, web/features/create/Create.tsx:109-136 clears B. Reproduced in Edge. Also test a lost response followed by a changed title and retry since the same ID may update A.
- L5 High, UX-6 and F9. Delay /save for Add to today from Planner. Open a scripting session, Show everything, Edit content and change the title. Release the response. web/app/Workspace.tsx:244 closes the new drawer without confirmation. Reproduced in Edge.
- L6 F9. Full Edge runs twice failed tests/e2e/unsaved.test.ts:70 after seven Escape presses. The New topic form intercepted Keep editing. All five cases passed isolated. Determine timing cause before changing the test.
- L7 F2. Only Pending appeared with three undated Planner rows (Pending, Done, Skipped) on initial load. See src/planner.ts:6 and web/app/useEntryPages.ts:46. L8 05A. Create entries has an unnamed return button (web/app/WorkspaceHeader.tsx:6). Both reproduced in Edge.
- L9 Before updating, reconcile PRIVATE_LAUNCH.md B2-B4 with A and D2. B3 overwrites host Compose, B2 asks for a PC copy despite NAS-only retention. Require a separate dated pre-update backup because D1 replaces the same day's dump. Preserve the host bind and verify it before startup.

### Launch evidence

Live code and dependency checksum matched local 5901af2. Pool online, zero reported disk or scan errors, database host bind confirmed, loopback app, 0 restarts or OOM kills, correct limits. App 69-71 MiB, database 43 MiB idle. Anonymous 403, Windows certificate 200. Three accounts. Daily dump readable via pg_restore to null, not a fresh restore. Enabled 03:30 job, script timestamp 11:04 and latest dump 14:09. Confirm a scheduled run before the next manual backup. A6 other devices, A8 PC and phone scenarios, A9 Immich import and A10 cutover remain. A pool loss can take both data and backups.

Windows checks, build and bundle passed. Standard 265 passed, PostgreSQL and Linux shutdown skipped. Edge 134/135 twice. Disposable local PostgreSQL 17 integration 100 passed, PGlite-only and Windows shutdown skipped. Shutdown passed separately in Linux Docker.

## FIX-05 local changes, 28 December 2026

The L1-L9 findings above describe the reviewed build. These corrections await owner review before deployment.

- L1 and L2. Initial reads pin the first owner across pagination and retries. Export checks the displayed owner on the download itself against the authenticated session. Stale tabs must reload. See historyStore, export and isolation tests.
- L3. Create loads its library in pages on demand. Dated plans still bring their family into the agenda. The one- and three-year fixtures both returned 61,113 bytes of Create records on startup. Opening the full library still uses memory proportional to its size. See DECISIONS.md and integration/history.
- L4 and L5. Only clear an unchanged submitted idea, preserve a changed draft across uncertain saves and close only the original details drawer. Edge regression scenarios delayed the responses and dropped an acknowledgement.
- L6. Handle Escape on the changed drawer and confirmation separately. The repeated Escape test now checks four bursts. A separate stress run passed ten bursts.
- L7 and L8. Keep undated Planner rows across statuses on reload and give the Create return control a name. Covered by removal and Create browser tests.
- L9. Part B stages Compose separately, requires a bind comparison and makes a unique NAS-only rollback file. Two same-second copies survived a daily file replacement in a disposable Linux shell simulation with a stubbed archive check. No live update or rollback was attempted.
- Test reliability. The first Edge run counted a previous page's late history request in the startup measurement. Wait for the original page to settle before observing the reload. The exact expected request list remains unchanged.
- Final verification. Next up relied on a timer or incidental render after focus. Explicitly refreshing on focus passed the existing afternoon test. npm run verify passed with 269 standard and 140 Edge passes. The two Windows skips were covered separately by PostgreSQL 17 integration (102 passed, PGlite-specific and shutdown cases skipped) and Linux shutdown (passed).

## BLOCK-01 calendar and attachment review

Create has a week and month selector, undated idea list and per-platform posts. Its scheduled open work appears in Today and Planner as a reference that opens Create details. It must not inherit generic task attachments. Learn shows topics and due recalls. Study blocks live in Today and Planner. Recall intervals follow days 1, 3, 7, 14 and 30 with a next-day retry after a miss. There is no dedicated Learn calendar. The owner requested LEARN-01 for this gap. Requirements are in SCOPE.md section 3. Implementation and validation remain pending.

New options use the saved area and clear activity names on default Planner entries. Legacy links remain visible for removal. Weekly copying checks the destination again, including routine exercise categories. An older test required copying a topic to Gym, now explicitly excluded. Attached routine titles identify the chosen gym day without inventing a rotation. Custom names with no recognizable purpose need the appropriate area. No stored data migration.

## GYM-2 iPhone follow-up, 29 December 2026

Built together with REHAB-1, awaiting review and an iPhone check. The original finding follows.

Open on 86205b3. The owner opened “Gym with wife” and expanded “Choose gym day”. The only instruction was to create a routine elsewhere. Edit block also lacked a workout choice. Verify with an account that has no routines before testing saved workouts. Adding a sample routine alone would hide the issue. See SCOPE.md, Gym blocks (04).

## REHAB-1 follow-up to GYM-2

Owner request, built and awaiting review. Verify direct Rehab setup from Today and Planner with an empty exercise library and no routines. The user must be able to save and run a one-off session without creating a Planner routine. See SCOPE.md, Rehab blocks (04).

## Local integration after 6a08ca0

Owner confirmed Gym and Rehab animations. The remote branch and live frontend previously matched 6a08ca0. Targeted review covered exercise selection, dated study sessions, household meal choices and the existing one-command NAS receiver. Its archive checksum verifies contents. The transfer is unencrypted and remains suitable only for a trusted LAN. No live deployment performed here.

During 04C–07 integration the initial test pass found a failing calendar fixture, missing account isolation cases, a stale count of startup SQL statements and household disclosure text that broke three browser flows. The suite now checks each expected idempotent statement, the new routes, Life data ownership and missing MCP authorization. The household disclosure names both shared lists. Focused reruns passed. See BODY.md, LIFE.md, REPORTING.md and INTEGRATIONS.md for scope and limitations.

## 07A weekly planning

A stale approval button must not authorize removal if a plan has since been applied and an assistant has proposed undo. Separate decision names and state checks reject the stale action. The weekly MCP integration test covers this transition, owner isolation, conflict refusal, revision changes, request replacement, retries and revocation. The native plan test verifies one approval and undo across domains. Edge covers the mobile review and conflict controls. No hosted client or live access tested.
