# Functional completeness audit

ENG-01 recorded F1 to F5 at `051cad9`. An independent audit during ENG-02 checked them again at `d3e6215`, corrected them and added the rest. It drove the built app in Chromium on Linux with two synthetic accounts and three years of generated history. No application code changed. **Nothing here is approved for implementation.** The proposed order is in [BUILD.md](BUILD.md).

34 findings: 8 High, 16 Medium, 10 Low. By type: 17 confirmed defects, 12 missing requirements, 3 planned, 2 optional. No leak between accounts and no loss of saved rows was found. Findings starting with AQ are in [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md). Paths are relative to the repository root.

| Term | Meaning |
| --- | --- |
| Confirmed defect | The app contradicts itself, its scope or what the screen says |
| Missing requirement | Needed for the stated purpose, not built and not in a later slice |
| Planned functionality | Already part of a later slice |
| Optional improvement | Useful, with a workable alternative today |

## Decisions for the owner

1. F10: what counts as a completed rehab session, and how skipped sessions count.
2. F27: what completes a Minimum day. The scope suggests Study 20 and Revision 5.
3. F17: recall intervals after day 30.
4. F23: whether general recurring tasks are in scope.
5. F5: whether changing a goal starts a new dated goal.
6. F3: whether removed entries are kept for good or for a set time.

## Findings

### High

#### F1 · Unticking and reticking a step moves its history to today

- **Agenda / Training** · Confirmed defect · High
- **Evidence:** A plan step logged Done 9 days ago (17 Dec) with sets. Open that past day, untick and retick the step. The stored log day becomes 26 Dec. `BlockDetails.tsx` `Plan` writes `day: day()` on each toggle. From source, the Skip action does the same, and a first log on a past block defaults to today, unlike the ride form, which uses the block's date.
- **Expected:** The recorded date changes only when the user edits it. A first log defaults to the block's date.
- **Actual:** The date is overwritten; sets are kept.
- **Impact:** Two taps change two weeks of gym totals, goals and 'last time' comparisons.
- **Correction:** Keep `entry.day` when it exists, otherwise use the block date capped at today.
- **Depends on:** None
- **Milestone:** FIX-01
- **Verified:** Reproduced in browser

#### F2 · An undated Planner entry disappears from every list

- **Inbox / Planner** · Confirmed defect · High
- **Evidence:** Capture an Inbox item, edit it, set Area to Planner, leave Date blank, save. It is absent from Today, Planner, Inbox, Learn, Create and Life. The Planner filter is `!!i.date` (`web/main.tsx`, `visible`), and Planner has no other entry list. '+ New entry' defaults to area Planner, so clearing its date does the same.
- **Expected:** The entry stays visible, for example under Unscheduled.
- **Actual:** Saved successfully, then only findable by searching its text.
- **Impact:** A task the user believes is planned is silently lost from view.
- **Correction:** List undated Planner entries in Planner in an Unscheduled group. That also recovers already hidden ones.
- **Depends on:** None
- **Milestone:** FIX-02
- **Verified:** Reproduced in browser
- **Resolved:** 27 December 2026, FIX-02. Planner has an Unscheduled group.

#### F3 · Entries cannot be archived, deleted or restored

- **All entries** · Missing requirement · High
- **Evidence:** The editor offers Save and Cancel only. States are Pending, Done and Skipped (`src/contracts/plan.ts`). There is no server path to remove an entry. SCOPE's build gate asks for archive in each area.
- **Expected:** A reversible way to remove a mistaken, duplicate or cancelled entry.
- **Actual:** The only options are a false Done or Skipped, and the row stays in lists and reports.
- **Impact:** Typos and duplicates accumulate for years and distort skipped and completed counts.
- **Correction:** Add an archived flag with a restore list. Keep generated IDs reserved so templates do not recreate them, and keep linked logs.
- **Depends on:** Schema and `Item` contract; ENG-04 contracts help but are not required.
- **Milestone:** FIX-02
- **Verified:** Reproduced in browser for the controls; Source only for the server
- **Resolved:** 27 December 2026, FIX-02. Entries can be removed, brought back with Undo and restored from Removed entries. Kept for good, which answers question 6 until the owner decides otherwise.

#### F6 · Replacing a block's plan removes its logged work from Progress but not from Health

- **Training / Progress** · Confirmed defect · High
- **Evidence:** Attach a Gym routine to today's block and log Bench press 8 × 60 kg as Done. Progress Strength shows 60 kg. Choose Replace plan with another routine. Health > Gym still shows the session; Progress Strength shows a dash. `report()` calls `exercises(live, …)` with archived plans filtered out (`web/features/progress/progressMetrics.ts`), while Health passes all records. The Rehab row also drops archived plans.
- **Expected:** The same logged set counts in both screens. The app says the replaced plan and its log stay on record.
- **Actual:** Health and Progress disagree, and the weekly export loses the lift.
- **Impact:** Performed work vanishes from trends and goals.
- **Correction:** Resolve plan history from all plans in `report()`, keeping only archived logs out. Decide whether completed rehab in a replaced plan counts, and use one rule in both modules.
- **Depends on:** None. Shared metric rule fits ENG-03.
- **Milestone:** FIX-01
- **Verified:** Reproduced in browser (Strength); Source only (Rehab)

#### F7 · Planner renders every dated entry ever made, oldest first

- **Planner / all entries** · Confirmed defect · High
- **Evidence:** Three years of entries (7,665) at 375 px rendered 7,665 rows on a page 558,799 px tall, with today at the bottom. Changing Day does not filter the list. In a separate measurement with 8,760 entries each Quick capture keystroke took about 115 to 130 ms on a desktop, since the capture text re-renders every row. `visible` in `web/main.tsx` has no date window.
- **Expected:** Planner opens around the chosen day and shows older entries on request.
- **Actual:** A complete ascending history. Today is always at the bottom.
- **Impact:** Planner's list becomes unusable within months; the week view is the only workaround.
- **Correction:** Default to the selected day or week, with explicit earlier/later paging. Virtualisation is not needed then.
- **Depends on:** None. Paged reads are separate (F20).
- **Milestone:** FIX-02
- **Verified:** Reproduced in browser
- **Resolved:** 27 December 2026, FIX-02. Planner shows seven days from the chosen one.

#### F8 · Unfinished items from earlier days are not shown

- **Today** · Missing requirement · High
- **Evidence:** A Pending 'Pay electricity bill' dated yesterday. Today shows only today's entry and no hint of the other. SCOPE screen 1 requires 'unfinished items'; it also forbids silent rollover.
- **Expected:** A compact 'Unfinished earlier' line that opens the items to complete, reschedule or skip.
- **Actual:** Nothing. The user must go back day by day or find it in Planner.
- **Impact:** Missed bills and tasks are forgotten, the main failure a planner should prevent.
- **Correction:** Show a count with a list. Never move dates automatically. Leave routine blocks out or group them.
- **Depends on:** F3 is useful for clearing old items.
- **Milestone:** FIX-02
- **Verified:** Reproduced in browser
- **Resolved:** 27 December 2026, FIX-02. Unfinished from earlier lists tasks and goals. Blocks of a routine are left out.

#### F9 · Closing a drawer or navigating away discards typed work without warning

- **Forms (all modules)** · Confirmed defect · High
- **Evidence:** Learn > New topic, type a 500 character note, press Escape. The drawer closes, no prompt, and reopening is empty. From source, a click beside the drawer does the same. The entry editor is discarded when another area is tapped. `ui/Drawer.tsx` has no dirty check.
- **Expected:** A prompt, or the draft kept, when a changed form is closed.
- **Actual:** Immediate loss.
- **Impact:** Interview feedback, recipes with many ingredients and set logs are long forms, often on a phone.
- **Correction:** Track dirty state once in `RecordForm` and `Drawer`; confirm only if changed.
- **Depends on:** Best placed with ENG-03 shared form work.
- **Milestone:** FIX-04, after ENG-03B
- **Verified:** Reproduced in browser

#### F20 · Every load and conflict reads the whole history

- **Startup and conflict recovery** · Confirmed defect · High
- **Evidence:** About 3 years of synthetic use (7,665 entries, 16,974 records) makes `/read` 7.6 MB uncompressed. A heavier three-year account reached 12 MB. Under 256 MiB and half a CPU, a five-year account of 20 MB ended in an out-of-memory kill in 2 of 3 runs. Full measurements are under AQ-01 in ARCHITECTURE.md.
- **Expected:** Startup cost does not grow with every year.
- **Actual:** Linear growth.
- **Impact:** Slow start in year one. After several years of heavy use the app can stop when a screen loads.
- **Correction:** Load current data and a recent window, with older history on request. Do not reload everything after a conflict. Let the proxy compress.
- **Depends on:** ENG-03B. Progress and recall need some older rows
- **Milestone:** ENG-07
- **Verified:** Measured on Linux with PostgreSQL 16 and with PGlite. Not measured on the NAS

### Medium

#### F4 · Today does not mean today: it keeps an old date, including across midnight

- **Today / navigation** · Confirmed defect · Medium
- **Evidence:** Open at 23:59:50, advance the browser clock 8 hours and fire visibilitychange. The heading stays 26 December on 27 December. Tapping Today keeps 26 December. `date` is initialised once in `web/main.tsx`. There is no 'back to today' control on Today.
- **Expected:** Tapping Today goes to the current IST day, and an untouched view rolls over.
- **Actual:** Yesterday remains until the user edits the date or reloads.
- **Impact:** A phone tab left open overnight shows and edits the wrong day; new entries default to it.
- **Correction:** Reset the date on Today navigation. On visibility change, move to the new day if the user was on the old current day and no form is open.
- **Depends on:** None
- **Milestone:** FIX-02
- **Verified:** Reproduced in browser
- **Resolved:** 27 December 2026, FIX-02. Today opens the current day in India, and an untouched view follows midnight.

#### F5 · Editing a goal rewrites how past weeks are judged; archived goals cannot be recovered

- **Progress goals** · Confirmed defect · Medium
- **Evidence:** Weight goal 82 to 75 kg. The week of 7–13 Dec reads 'Improved, 42% of goal'. Edit the goal to 70 to 85 kg. The same past week now reads 'Further away, 60% of goal'. Archive it: it disappears from Goals, no Restore exists, and the past week loses its goal. Weekly export uses the same live goal.
- **Expected:** A finished week keeps the goal in force then, and an archived goal can be viewed and restored.
- **Actual:** One mutable goal per measure is applied to all history.
- **Impact:** Past reviews change over the years and reached goals leave no record.
- **Correction:** Close the old goal and start a new dated one on a material change; choose the goal by week. Add the existing Removed list.
- **Depends on:** Data decision on replacement goals
- **Milestone:** Restore: FIX-03. Dated goals: 06
- **Verified:** Reproduced in browser

#### F10 · Progress shows 100% rehab when most prescribed sessions were skipped or missed

- **Progress / Rehab** · Confirmed defect · Medium
- **Evidence:** Four rehab blocks this week with 3 steps each: one Done, two blocks Skipped, one Pending. Health says "3 of 12 done". Progress says "Sessions completed 100%", "1 of 1 logged sessions · 3 missing". Three rules exist: Health goals count a plan once any step is Done or Partial, Health adherence counts exercises, Progress counts a session only when every exercise is Done. The same data can read "reached", "1 of 2" and "0%".
- **Expected:** Explicitly skipped sessions count as skipped, and both screens give one adherence figure or clearly distinct names.
- **Actual:** Skipped blocks are 'missing'. The headline rises when sessions are not logged. One unlogged block hides the goal for the week.
- **Impact:** A false impression of adherence to prescribed rehab.
- **Correction:** Agree on the definitions, name each rule and keep them side by side. Let a Skipped block count as skipped. Do not count today's pending block as missing.
- **Depends on:** Decide the definition with the owner.
- **Milestone:** FIX-01, after the owner defines the rule
- **Verified:** Reproduced in browser

#### F11 · A finished interview awaiting a result stays 'Next up'

- **Career / Today** · Confirmed defect · Medium
- **Evidence:** Round today 00:01 for 1 minute, outcome Scheduled, plus a Pending block at 23:30. Hours later Today still shows the interview as Next up. The row has no complete control. Outcomes are Scheduled, Passed, Failed, Cancelled (`src/contracts/career.ts`).
- **Expected:** Next up moves on after the interview; the user can record that it took place and is awaiting a result.
- **Actual:** It blocks Next up until a false Passed, Failed or Cancelled is chosen.
- **Impact:** 'What do I do next?' is wrong for the rest of every interview day.
- **Correction:** Ignore ended rounds in `NextAction`, and add an 'Awaiting result' outcome.
- **Depends on:** Optional contract change for the outcome.
- **Milestone:** FIX-03
- **Verified:** Reproduced in browser

#### F12 · Archiving the only application hides an active job

- **Career** · Confirmed defect · Medium
- **Evidence:** Add job, add application, archive the application. The default list says 'No matching roles', the Saved filter has 0 matches, and it appears only under Archived. `Career.tsx` builds rows from applications whenever any exist.
- **Expected:** The still active job returns to Saved.
- **Actual:** The active job is shown as archived.
- **Impact:** A role can be lost after correcting a mistaken application.
- **Correction:** If all applications are archived and the job is not, add a Saved row.
- **Depends on:** None
- **Milestone:** FIX-03
- **Verified:** Reproduced in browser

#### F13 · Private data never refreshes, so the first action on a second device fails

- **Concurrency** · Confirmed defect · Medium
- **Evidence:** Open Today. Save a sleep record from another session. Return to the first (focus and visibility events fired) and tick a task. It shows Conflict and the task stays unticked. The revision covers the whole account, so unrelated changes conflict.
- **Expected:** Current data on return, and unrelated edits do not collide.
- **Actual:** Stale screen, then a failed tap that must be repeated. No data is lost.
- **Impact:** Daily friction for anyone using phone and PC.
- **Correction:** Check the revision on becoming visible, as shared meals do. After a conflict, retry once automatically if the same item did not change.
- **Depends on:** Household refresh pattern; ENG-03 app coordination.
- **Milestone:** FIX-04, after ENG-03B
- **Verified:** Reproduced in browser

#### F14 · A second tick made while the first is saving is silently ignored

- **Today** · Confirmed defect · Medium
- **Evidence:** With 700 ms save latency, tick One, then Two 150 ms later. One is done, Two stays pending, no message. `Toggle` returns early when busy and uses only `aria-disabled` (`ui/Agenda.tsx`).
- **Expected:** Both are saved, or the control visibly refuses.
- **Actual:** The second tap is lost.
- **Impact:** Ticking several items in a row is the most common action, and remote NAS access is slower.
- **Correction:** Queue toggles, or show them optimistically as groceries do.
- **Depends on:** ENG-03 save coordination
- **Milestone:** FIX-04, after ENG-03B
- **Verified:** Reproduced in browser

#### F15 · An already planned day cannot be switched to another template such as Sick

- **Planner** · Missing requirement · Medium
- **Evidence:** Generate a Work day, choose Sick. 'No missing entries', Apply is disabled. Recovery mode only makes Study and Revision optional; Cycling and Gym stay Pending. Each must be opened, Edit block, State, Skipped, Save, because the block drawer has no Skip.
- **Expected:** A previewed 'change this day' that skips or replaces untouched generated blocks, and a direct Skip action.
- **Actual:** Many taps per block, on a sick day.
- **Impact:** The 'one or two taps' goal fails when plans change, and leftovers look like missed work.
- **Correction:** Add Skip to the block drawer first. Then add a previewed template switch that only touches Pending, unedited routine blocks with no logs.
- **Depends on:** F3 semantics for removed occurrences
- **Milestone:** Skip in the block drawer: FIX-03. Template switch: later 02B refinement
- **Verified:** Reproduced in browser (template and mode); Source only (no Skip in drawer)

#### F16 · Either person can change or move a past shared meal, altering the other's history

- **Household meals** · Missing requirement · Medium
- **Evidence:** Partner opens yesterday's dish: Swap, Edit and Remove are offered. The partner then saved it as another dish today. The first account's yesterday no longer shows the planned meal, only its food log, and the moved meal counts as not logged. The screens do not show who changed it. SCOPE 04B says editing next week preserves past meals.
- **Expected:** Past planned meals are protected or changes are explicit.
- **Actual:** Past days are as editable as future ones. Food logs themselves are safe.
- **Impact:** Planned versus eaten history changes without the owner knowing.
- **Correction:** For past days, offer corrections only with a confirmation, disallow moving a logged meal, and show the last editor.
- **Depends on:** The server can compare the stored day. It must not reveal whether the partner logged it.
- **Milestone:** Later 04B refinement
- **Verified:** Reproduced in browser (controls and result); edit sent via API

#### F17 · Recall ends for good after day 30, or after one late recall

- **Learn** · Missing requirement · Medium
- **Evidence:** `nextRecall` returns blank after a pass on or after learned+30. For a topic learned 1 Jan with its first recall on 15 Feb, one pass ends the schedule. Learn then shows 'Not scheduled', the same as a topic never scheduled.
- **Expected:** A finished schedule is labelled, and long-term review is possible.
- **Actual:** The topic never comes back on its own.
- **Impact:** For multi-year learning, most topics silently drop out. SCOPE only fixes the initial dates, so the later rule is an open decision.
- **Correction:** Label it 'Schedule complete'. Let the user restart or continue at longer intervals.
- **Depends on:** Owner decision on intervals
- **Milestone:** Later Learn refinement
- **Verified:** Reproduced by running the app's function; label is source only

#### F18 · An expired session loses a form in progress

- **Accounts** · Confirmed defect · Medium
- **Evidence:** Start an entry with notes, end the session, press Save. The message says to sign in again, but there is no form for it. A reload is needed and discards the text. Sessions last a fixed 7 days (`src/server.ts`). In the other direction, a server failure while loading shows the sign-in page as if the user were signed out.
- **Expected:** Sign in again in place and keep the form.
- **Actual:** A dead end.
- **Impact:** Roughly weekly chance of losing typed work.
- **Correction:** Tell an expired session from other failures. Sign in over the current page and keep its state. Offer Retry for a failed load.
- **Depends on:** F9
- **Milestone:** FIX-04, after ENG-03B
- **Verified:** Reproduced in browser, both directions

#### F19 · Export cannot be restored and is not complete

- **Data portability** · Planned functionality · Medium
- **Evidence:** Export JSON contains items, modes, templates, records and home. It has no version, account settings or uploaded files, and not even the list of uploads that recipes refer to. The menu has no import. Restore and import preview belong to 06.
- **Expected:** A versioned export that can be previewed and restored, with uploads.
- **Actual:** A readable copy only.
- **Impact:** Users may take the button for a backup. Until 06, only the database backup protects them.
- **Correction:** In 06 add a version, a media manifest and files, and a tested restore. Meanwhile state on the button that it is not a full backup.
- **Depends on:** Media storage; ENG-04 contracts
- **Milestone:** 06
- **Verified:** Reproduced in browser

#### F21 · No view beyond eight weeks

- **Progress** · Missing requirement · Medium
- **Evidence:** Trend and Patterns are fixed to 8 weeks (`earliest = start − 49 days`), and the only navigation is one week at a time. Last year is about 52 taps away.
- **Expected:** Monthly or yearly trends and a way to jump to a date.
- **Actual:** Eight-week windows only.
- **Impact:** The stated second purpose, a record over decades, cannot be explored.
- **Correction:** Add a date jump, then monthly aggregates.
- **Depends on:** F20 if history is paged; 04C trends from baseline
- **Milestone:** Date jump: later Progress refinement. Aggregates: 06
- **Verified:** Source only

#### F22 · Search covers entry titles and notes only and is hidden on most screens

- **Search** · Planned functionality · Medium
- **Evidence:** `visible` in `web/main.tsx` searches entries. Recipes, topics, jobs, logs and reflections are not searched. The button is hidden on Career, Learn, Health and Progress. Career and Learn have their own search; the recipe list and the exercise library have none.
- **Expected:** One search over the user's records.
- **Actual:** The user must know which screen holds a record.
- **Impact:** Grows worse with years of data.
- **Correction:** Cross-area search in 05 as planned. Add a filter to recipes and the library earlier.
- **Depends on:** 05 retrieval
- **Milestone:** 05
- **Verified:** Source only

#### F23 · No weekly, monthly or yearly recurrence for ordinary tasks

- **Planner** · Missing requirement · Medium
- **Evidence:** Repetition exists only as day templates applied by hand for 1 or 7 days and as copying a week. Copying leaves tasks out by design. Rent, birthdays, renewals or 'every Tuesday' must be re-entered. Templates also cannot be tied to weekdays.
- **Expected:** A repeating entry with a simple rule and per-date exceptions.
- **Actual:** Manual weekly work.
- **Impact:** A forgotten weekly step means nothing is planned at all.
- **Correction:** Decide scope first. Smallest step: weekday-to-template mapping when filling a week, then simple rules.
- **Depends on:** F3 for single versus future occurrences
- **Milestone:** Needs a scope decision; 05 covers maintenance by time
- **Verified:** Source only

#### F24 · Follow-up dates are never surfaced outside Career

- **Career / Today** · Missing requirement · Medium
- **Evidence:** An application with next step 'Send portfolio' and follow-up today. Today does not mention it. In Career it is only a small date in an unsorted list. SCOPE 8 asks for upcoming deadlines.
- **Expected:** Due follow-ups appear on Today like due recalls.
- **Actual:** The user has to check Career.
- **Impact:** Missed recruiter deadlines.
- **Correction:** Add a 'follow-ups due' row on Today for active, non-final applications.
- **Depends on:** None
- **Milestone:** FIX-03
- **Verified:** Reproduced in browser

### Low

#### F25 · A completed Gym or Cycling block still reads 'Not logged' in Health

- **Agenda / Health** · Optional improvement · Low
- **Evidence:** Mark 'Gym with wife' and 'Cycling' Done with no routine or ride. Health says gym, cycling not logged and rehab 'Nothing prescribed'. The blocks come from the default template, which cannot carry a routine, so routines must be attached per block or copied with a week.
- **Expected:** The difference is explained, and usual blocks arrive with their routine.
- **Actual:** Two answers to 'did I train today?'.
- **Impact:** Extra administration every day, or training goals that never move.
- **Correction:** Allow an optional default routine on a template slot. On completion, offer to log the ride or session.
- **Depends on:** Template contract
- **Milestone:** 04 follow-up
- **Verified:** Reproduced in browser

#### F26 · Changing the check-in date clears typed values

- **Progress check-in** · Confirmed defect · Low
- **Evidence:** Daily check-in, type weight 72.4, then change the date to yesterday. The weight is blank. The form is keyed by date.
- **Expected:** Typed values survive or a prompt appears.
- **Actual:** Silently cleared.
- **Impact:** Backdating is common; the user may save an empty check-in.
- **Correction:** Choose the date first, or keep changed fields when that date has no check-in.
- **Depends on:** F9
- **Milestone:** FIX-03
- **Verified:** Reproduced in browser

#### F27 · A Minimum day is only 'complete' when every block is done

- **Today modes** · Confirmed defect · Low
- **Evidence:** Minimum mode, Study 20 and Revision 5 done, Cycling skipped, others pending: '2 of 7 complete', no completion message. The message requires all own entries Done, so one Skipped block prevents it. SCOPE says completing the minimum plan counts as success.
- **Expected:** Finishing 20 + 5 minutes is recognised.
- **Actual:** It reads as an incomplete day.
- **Impact:** Undermines the purpose of reduced days.
- **Correction:** Define the minimum plan as Study and Revision, and do not let skipped blocks prevent it.
- **Depends on:** Owner to confirm the definition
- **Milestone:** FIX-03, after the owner confirms the definition
- **Verified:** Reproduced in browser

#### F28 · Today does not pick up the partner's meal changes

- **Household** · Confirmed defect · Low
- **Evidence:** Partner adds a meal for today while the first account has Today open. After 6.5 s it is absent. Only Food > Week and Groceries poll.
- **Expected:** Today's shared meals refresh on return.
- **Actual:** Stale until reload or a visit to Week.
- **Impact:** Cooking the wrong meal after a late swap.
- **Correction:** Call the existing refresh from Today when visible.
- **Depends on:** F13
- **Milestone:** FIX-04, with F13
- **Verified:** Reproduced in browser

#### F29 · No password change, session list or account removal

- **Accounts** · Planned functionality · Low
- **Evidence:** The menu offers only Export JSON and Sign out, and the server has no such route. The one invitation secret works repeatedly until changed.
- **Expected:** Self-service basics.
- **Actual:** Changes need direct database access.
- **Impact:** A lost phone or known password cannot be handled by the user.
- **Correction:** Password change that revokes other sessions first. Expiring invitations as planned.
- **Depends on:** None
- **Milestone:** 07
- **Verified:** Source only

### Smaller gaps

All are Low severity and confirmed from source only.

| ID | Module | Type | Evidence and actual behavior | Expected and correction | Impact | Depends on, milestone |
| --- | --- | --- | --- | --- | --- | --- |
| F30 | Inbox | Missing requirement | Assigning a capture to an area creates an entry there. It cannot become a topic, recipe or job. | Offer to create the structured record from the capture. | Retyping | None, 05 |
| F31 | Learn | Missing requirement | A saved attempt or recall can be archived and restored, not corrected. A recall always records today. | Edit result and date, then recalculate the schedule. | A wrong tap changes the schedule | F17, later Learn refinement |
| F32 | Agenda | Missing requirement | A routine on a block can be replaced, not detached. A ride target can be changed, not removed. | Add a remove action that keeps logs. | Leftover plans look unfinished | F6, later 02A refinement |
| F33 | Progress | Missing requirement | A daily check-in can be edited, not archived. | Archive and restore like other records. | A check-in on the wrong day stays | None, 04C |
| F34 | Planner | Optional improvement | No undo for a whole confirmed week and no bulk changes. | Undo right after confirming, limited to untouched blocks. | Many taps after a mistake | F3, later 02B refinement |

## What changed from the first audit

| Item | Result |
| --- | --- |
| F1 | Confirmed and wider. Skip also moves the date, and a first log on a past block defaults to today. |
| F2 | Confirmed and wider. It also affects a new entry whose date is cleared. |
| F3 | Confirmed. |
| F4 | Confirmed. Midnight and returning to the tab, left open before, also fail. |
| F5 | Confirmed and wider. Editing a goal also changes the verdict on past weeks. |
| Career, archiving the only application | Was an open question. Reproduced as a defect, F12. |
| Replaced plan leaves history visible | True in Health, wrong for Progress, F6. |
| No overdue list | Was listed as a gap. Scope screen 1 requires unfinished items, F8. |

## Known and deferred

Not counted above: copied durations after a later mode change and week drafts lost on reload (02B), the YouTube-only change (02A), 04 wording, 04C measurements, and Create and Life workflows (05).

## Checked and working

- Links to another account's job or block were rejected. A non-member's shared write and grocery tick were refused. Neither account's private logs appeared in the other's data.
- A food log kept its content after the partner changed the shared meal. Conflicts were reported and did not overwrite.
- 19 screens at 375 px had no sideways scrolling and no page errors. With three years of data Health and Progress stayed responsive.

## Not checked

PostgreSQL through the browser, the NAS, an HTTPS proxy, Safari, real phones, screen readers, full keyboard use, contrast, offline use, access to another account's real uploaded file, and two people joining or leaving at the same moment.

## Acceptance for future feature reviews

For each workflow, check create, find, inspect, edit, correct, remove, restore and the effect on other screens. Exercise empty, missing, duplicate, failed and conflicting saves. Include keyboard and narrow-screen use, a second account for sharing, and reload after saves. Evaluate filtering, sorting, duplication and bulk actions where useful. Mark outcomes as verified, gap, planned, deliberately excluded or untested. Record evidence and unresolved decisions. A checklist does not authorize new scope.
