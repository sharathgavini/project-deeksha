# Deeksha · Development plan
**Scope locked · 25 December 2026**
Build target 25 December. Private setup target 26 December. These are targets, not evidence of release readiness. The current repo contains a working foundation. The three reference screens below are planned work.

## Protect the UI development budget

The budget covers coding assistant usage while designing, implementing and reviewing screens. App runtime settings are independent. Choosing a local model in Deeksha does not change which model your code editor uses.

**Default to local execution.** Use your editor’s local coding model with this checked-out repository for routine changes. Run compilation, tests, formatting, previews and repeated scaffolding directly on the machine. Choose a hosted model only for a specific decision or reproducible blocker. Never automatically fall back to a paid model.

| Development pass | Default owner | Deliverable and stop condition |
|---|---|---|
| Shared visual direction | One optional hosted design pass | Agree on structure, spacing, type and navigation using Today. Stop after one candidate. |
| Career and Health | Local coding model | Reuse Today’s components. Submit only missing patterns for review. |
| Design review | Human first, one optional hosted critique | Review three representative screens together. Record specific defects once. |
| Remaining screens | Local coding model and scripts | Assemble existing components. Run regression tests locally. |
| Integration and release | Local tests first | Reserve paid help for a narrow security, data integrity or integration problem. |

**Suggested limit** — two hosted UI requests across the design cycle, with no automatic retries. This is a manual request budget. Actual credits vary with model and context. Record usage when visible. If credits are low, set the remaining allowance to zero and continue locally. Never spend the reserve fixing formatting or asking for a second aesthetic variation.

## Reference screens before rollout

| ID | Work and starting paths | Accept when |
|---|---|---|
| UI-01 | Today. Start in `web/main.tsx`, `web/style.css` and `tests/e2e/today.test.ts`. Extract shared tokens, shell, agenda row, form controls and status feedback into `web/ui/`. | Existing sign-in, quick capture, workday generation, editing, mode switch and reload pass. No new data contract. |
| UI-02 | Career. Reuse the shell. Build a filterable job table, compact mobile list, detail drawer and interview timeline. | An isolated synthetic fixture with two applications for one posting opens the right rounds. Keyboard close restores focus. Production persistence belongs to 03. |
| UI-03 | Health. Reuse forms and drawers. Add metric rows, a trend with text equivalent and a meal log. | Fixtures distinguish missing data from zero. Quantity and unit stay legible on a phone. Production persistence belongs to 04. |
| UI-04 | Review the three screens together. Record the accepted component inventory and screenshot references in `docs/DESIGN.md`. | Resolve specific accessibility or layout failures, record approval status, freeze shared patterns and remove demo-only entry points from production. |

Use the same synthetic records at 375, 768 and 1320 px. Check empty, populated, long text, error and reduced-day states where relevant. Keep main actions visible, touch targets at least 44 px, keyboard focus clear and the page free of horizontal overflow. Save screenshots locally. Send only changed regions to a model when useful. Use a quiet palette, subtle dividers, aligned numbers and one clear primary action. Avoid ornamental cards, gradients and filler text.

Reuse the agenda and date controls for Planner. Use table and drawer patterns for Learn, inventory and projects. Use timelines for interviews, maintenance and decisions. Use metric and trend components for Review. Extract shared behaviour once. Add a new component only when an existing one cannot represent the interaction. Preserve approved screens during targeted fixes.

## Checkpoint and resume

1. In the same checkout, run `npm run checkpoint`. Use `AGENTS.md` and the active ID in `CHECKPOINT.md`. Read just its row and relevant source files. Do not paste the full chat, repository or logs.
2. Work on one ID per pass. Add a small acceptance test first. Keep fixtures synthetic. Never expose personal records, tokens or database dumps to a coding model.
3. Run `npm run build` and `npm test`. For browser changes also run `npm run test:e2e`. Fix locally first. After two failed attempts with the same cause, save the reproduction and stop the retry loop.
4. Update the checkpoint before switching models. Record ID, changed paths, checks and failures, approved UI decisions, hosted requests used, remaining allowance and the next smallest action. Commit reviewed work with the checkpoint. On abrupt interruption inspect the working tree first. Git stores code, not an assistant’s conversation.
5. For a blocker, share only one failing case, expected result, short error and relevant files. Without paid credits, retain the blocker and proceed with an independent local task.

**Resume prompt for any coding assistant**

> Run npm run checkpoint. Read AGENTS.md and only the active task in docs/BUILD.md. Reuse existing UI patterns. Implement one bounded change, verify locally, update CHECKPOINT.md and commit reviewed work. No paid fallback or automatic retry loops.

## Functional delivery board

01 is the existing baseline. Complete UI-01 through UI-04 before rolling out more screens. Functional tasks keep their original IDs. Every slice needs persistence, usable controls, an error case and regression coverage. A fixture is never a completed feature.

| Slice | Target | Proof |
|---|---|---|
| 01 | Foundation | See checkpoint. Demo only. |
| 02 | Planner | Edit templates, generate occurrences twice without duplicates, move one manually, preserve completed logs and protect reduced days. Mutations typed and validated. |
| 03 | Learn and career (scope 3, 4) | Goodnotes reference, date-based recall, job import twice, two applications to one posting, timeline, calendar-ready interview, mistake to review. |
| 02A | Agenda details (scope 1, 2, 2A) | Attach a two-step routine, complete one step in Today, reload Planner and verify progress. Edit the source, move the block and verify the dated instructions and log survive. Reject cross-owner links. Open study, recall and round-specific prep from 03 via the agenda. In Today and Planner details, verify each assigned exercise loops beside its title. For both Gym and Rehab, test explicit acceptance via Use animation, saving without an animation, no automatic assignment on Save or Enter in the name field, retaining confirmed choices, alias suggestions, no match, preview, changing or declining a choice, one-tap YouTube search, saving, replacing and clearing a YouTube link, persistence after reload and rename, and unchanged dated plans. Reject invalid video links. Verify no exercise upload control, automatic external requests or video storage. Preserve existing private data and recipe media. Test multiple exercises in each, including a renamed exercise. Check mobile alignment, static icons with reduced motion and no icons on non-exercise steps. |
| 02B | Weekly planning (scope 2, 2A, 2B) | Preview and cancel a week copy, swap a block and confirm twice. No duplicate blocks or copied logs. Keep reduced days, exceptions and appointments intact on mobile and desktop. |
| 04 | Training and rehab (scope 5) | Record ride, sleep, gym sets, prescribed rehab and symptoms. Run a routine from Today, open a saved YouTube link or search by exercise name, verify text fallback and compare prior performance. |
| 04A | Recipes and nutrition (scope 5) | Scale one recipe to two portions. Check macros, fibre and missing inputs. Log a substitution, hydration, electrolytes and supplements. Verify original plan and recipe remain intact. |
| 04B | Weekly household meals (scope 5) | Share a seven-day plan, swap one meal and verify grocery totals for two portions without double counting. Check the list together. Verify private logs and targets stay isolated. |
| 06A | Progress (scope 8, brought forward by request) | Check Overview against source records, set a decreasing goal, compare eight weeks in Patterns with missing data, and save a private reflection in Review. Verify matched weekdays, export and mobile layout. |
| ENG-01 | Architecture audit and standards | Map existing ownership and failure modes in [Architecture](ARCHITECTURE.md). Agree on [engineering standards](ENGINEERING.md) and review stops. Documentation only. |
| ENG-02 | Feature folders and boundaries | After 04B approval, pilot Progress only. Move Progress.tsx, progressMetrics.ts and progress.css together under web/features/progress/. Update imports and references. Verify lazy loading, CSS order, test discovery, four views and export. Stop for review before moving other features. Keep [functional findings](FUNCTIONAL_AUDIT.md) separate. |
| ENG-03 | Frontend decomposition | Separate the four Progress views, then extract app coordination and feature workflows incrementally. Verify drafts, conflicts, keyboard focus, layout and both themes. |
| ENG-04 | Backend and contracts | Separate browser-safe contracts, request handling and domain persistence one area at a time. Verify old records, authorization, revisions, atomic writes and runtime packaging. |
| ENG-05 | Independent test suites | Prove nested discovery first. Split fixtures, unit, integration and browser scenarios. Run each independently and together. Account for every previous scenario. |
| ENG-06 | Quality checks and documentation | Automate formatting, lint and dependency checks. Verify with failing examples. Refresh diagrams and decision notes, rerun suites and compare resource and bundle evidence. |
| UX-1 to UX-5 | Phone use (scope "Phone use"). Owner priority on 28 December 2026, before 05A. | Capture an idea, add it to today with one tap from Planner and find it in Today under Anytime. Scroll Today at 390 pixels with the header still at the top. No overlap on any screen. |
| 05A | Independent content calendar (scope 6). Owner priority today, before 04C and 05. | Capture an undated idea. Schedule scripting, filming, editing and two platform posts. Open the script and tick shots from the calendar. Move one shoot across weeks. Publish one post manually and leave the other overdue. Verify planned dates, corrections, search, filters, session removal, archive and restore after reload. Test week and month views on mobile and desktop. Prove a second household account cannot read, edit, search or export the first account's content. Stop for review before collaboration. |
| 04C | Weekly measurements and progress (scope 5, 8) | Compare two dated check-ins across a missed week with mixed units and a missing measurement. Verify corrected deltas, aligned habit summaries, owner isolation, animation controls and equivalent static values with reduced motion. |
| 05 | Life and remaining Create work (scope 6, 7) | Move wheelset, retain service history, attach receipt privately, link decision, add review metrics and lessons to a published 05A item and retrieve it by search. |
| 06 | Reporting and data | Aggregate per-user weekly targets, import preview, restore and migration from legacy export, archived data recovery. |
| 07 | Access and integrations | Expiring invitations, permissions and revocation. Google personal calendar adapter with fixtures and scoped sync tests. MCP read/write contracts, controlled local-model test. |
| 08 | Release | Validate Compose, migrations, backup and restore, session expiry, owner isolation and sharing, mobile accessibility, offline/failure states. |
| 09 | Setup | NAS, private HTTPS, adapters approved by each user, real calendar round trip, backups and rollback. |
| 10 | Final system design and interview guide | Deliver `docs/SYSTEM_DESIGN.md` against the final reviewed code and verify the diagrams, examples and claims against the implementation and tests. |

If only a partial build is available on setup day, stage it privately with synthetic data. Keep the old dashboard and export. No destructive migration. First goal is a usable evening study routine.

## Proposed remediation backlog

Proposed in ENG-02. On 26 December 2026 the owner approved ENG-02A and ENG-03 to ENG-06 as one sequence without review stops between them. All five are done and approved. FIX-01 (F1 and F6) was approved on 27 December 2026. ENG-07 was reviewed and corrected, and FIX-02 was built, on the same day. Both wait for the review by Codex. The owner approved FIX-03 and FIX-04 on 28 December 2026. Both are built. ENG-02B and 04C below are **not approved**. [AUDIT_STATUS.md](AUDIT_STATUS.md) tracks each finding. Findings are in [FUNCTIONAL_AUDIT.md](FUNCTIONAL_AUDIT.md) (F) and [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) (AQ). Each row is a separate review stop.

| Order | Milestone | Contents | Why here |
| --- | --- | --- | --- |
| 1 | ENG-02A Safety net (new, taken from ENG-05) | Nested test discovery proven with a failing test, tests for every Progress measure, one standalone Progress browser scenario, demo script smoke test, shared base schema, three compiler flags. AQ-02, 16, 17, 18, 24 | Later steps rely on tests that barely cover Progress today. No behavior change. |
| 2 | FIX-01 History (new) | F1 and F6, done 27 December 2026. F10 with AQ-11 once defined | These change or hide what was already recorded. Fix before daily use. |
| 3 | ENG-02B Reliability (new) | AQ-04, 05, 06 | Three small behavior fixes, kept out of refactoring commits. |
| 4 | FIX-02 Finding and removing entries (new) | F2, F3, F4, F7, F8. Built 27 December 2026, in review | The planner has to stay usable after a few months. |
| 5 | ENG-03A Progress views | The four Progress views only | Small, and protected by 1. |
| 6 | 04C | As on the board | Safe once 1 and 5 are done. The owner may choose it earlier. |
| 7 | FIX-03 Small corrections (new) | F5 restore, F11, F12, F15 skip, F24, F26, F27. Built 28 December 2026 with F10 | Independent of each other and easy to review. |
| 8 | ENG-03B App coordination | Shared dates, styles and form helpers, then the typed request map (from ENG-04), then state transitions. AQ-07, 08, 09, 12, 14 | Drafts and refresh need one place that owns requests. |
| 9 | FIX-04 Drafts, sessions and refresh (new) | F9, F13, F14, F18, F28. Built 28 December 2026 | Uses 8 instead of patching each form. |
| 10 | ENG-07 Bounded loading (new) | F20 with AQ-01, AQ-10. Built 27 December 2026, in review | Changes what the client holds, so after 8. Required before real history is imported (06) and before setup (09). |

Changes to the existing engineering rows:

- **ENG-03** is too large for one review. After 03B, move one area at a time, and only when it is next to change.
- **ENG-04** keeps the app factory, contracts by area, entry limits and a schema version. Drop `src/modules/`. Finish the schema version before real data.
- **ENG-05** only splits the remaining browser scenarios, each moving with the area it covers.
- **ENG-06** import checks can start with ENG-03B, using the installed TypeScript compiler. A linter would be a new dependency and needs its own reason.

The remaining findings stay with the later slices named in the audit.

## Final system design and interview guide

First version written in ENG-06: [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md). Extend it with every slice.

Start with a two-minute project walkthrough and an architecture diagram. Cover every shipped slice, including how the design evolved. For each major decision, explain the requirement, constraints, alternatives considered, trade-offs, failure modes and verification. Link to the relevant code, tests and commits. Distinguish recorded decisions from retrospective analysis.

Include the data model, ownership and privacy boundaries, API contracts, UI state, accessibility, sequence diagrams, concurrency, recovery, performance, NAS resource limits, deployment, backups and scaling options. Use synthetic examples. Separate measured results, assumptions, known limits and future work.

Include debugging case studies and interview questions with concise answers and deeper follow-ups. For household groceries, trace a delayed response after a successful write, explain why both screens could disagree, and show how the regression test verifies convergence.
