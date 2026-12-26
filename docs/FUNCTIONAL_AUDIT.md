# ENG-01 functional completeness audit

Baseline `051cad9`. Read-only review of application code with targeted Edge checks in a disposable two-account demo. No feature fixes in ENG-02. Priorities below are recommendations for separate decisions. A source finding identifies an absent or limited path in the reviewed UI. It does not imply every alternative workflow was tested.

## First corrections to consider

| ID | Evidence | Reproduction and expected behavior |
| --- | --- | --- |
| F1 | Edge, [BlockDetails](../web/BlockDetails.tsx) | Open yesterday's completed gym block. Untick and retick Goblet squat. The log date moved from 25 to 26 Dec. Preserve the recorded date and sets unless explicitly edited. Test gym and rehab history, totals and previous-session comparisons. |
| F2 | Edge, [main](../web/main.tsx) | Capture a task, change Inbox to Planner, leave Date blank and save. It disappears from Inbox and Planner. Search still finds it. Provide a discoverable unscheduled list or prevent the move with an explanation. Keep already saved entries reachable. |
| F3 | Source, [planner types](../src/planTypes.ts) and [main](../web/main.tsx) | Captures, tasks, goals and dated blocks only offer Pending, Done and Skipped. Provide a reversible removal path. Decide single occurrence versus future changes, protect linked history and prevent regeneration or counting as skipped. Template removal only affects generation. No retention period agreed. |
| F4 | Edge, [main](../web/main.tsx) | Select 29 Dec in Planner on 26 Dec, then tap Today. It opens 29 Dec. Give users a direct way back to the current IST day. Check midnight and return from background separately. |
| F5 | Edge, [Progress](../web/Progress.tsx) | Archive a progress goal. The goal disappears and there is no restore control. Allow recovery without losing baseline or dates and define how to handle a replacement goal. Health training goals already have recovery. |

## Remaining module coverage

| Area | Existing support and gaps from source review |
| --- | --- |
| Today, Inbox and search | Entry search matches task titles and notes. Assigning a captured idea to an area creates an entry there. There is no direct conversion to a structured topic, recipe or job. No unified overdue list or bulk triage. |
| Planner and weekly planning | Preview, copy, swap and discard exist. Reload loses drafts. Mode changes after confirmation can leave copied durations unchanged. No clear way to undo a whole confirmed week. |
| Agenda and routines | Library items and routines support archive and restore. A dated routine can be replaced, but cannot simply be detached or restored from the block. Links can be removed. Ride targets offer change without a clear remove action. |
| Learn | Search, subject filters and topic editing exist. Attempt and recall history offers archive and restore without in-place correction. The recall controls record today's result, so correcting a mistaken past recall can change scheduling. |
| Career | Jobs, applications, stages and rounds have edit and archive paths. Search covers company and role. Archiving the only application hides the active job from normal results because rows follow its applications. Check whether it should return to Saved. |
| Health and training | Rides, FTP, goals, sleep and symptoms have record management. Exercise history is read-only. Corrections require finding the source block. A replaced plan can leave history visible without an obvious edit path. See F1. |
| Food and recipes | Recipe and intake records have editing and recovery. Recipe lists lack text search. Shared planning and private plans use separate flows. A private plan does not contribute groceries by design. |
| Household | Shared dishes and templates can be removed and restored. Copy fills free slots. Groceries derive from meals with no standalone shopping items. That is an optional extension. Week and Groceries poll for partner updates. Today can stay stale until refresh. |
| Progress | Dated check-ins and weekly reflections support editing. There is no check-in archive or restore action. Changing the check-in date remounts the form, so unsaved changes can be lost. See F5. |
| Create and Life | Generic entries exist. Production workflows, assets, maintenance and decision history belong to slice 05. |
| Account, export and media | Export JSON and sign out exist. No self-service session management, password change or full restore UI. A JSON export alone does not include media bytes. Recovery and access work belongs to 06–08. |

## Acceptance for future feature reviews

For each workflow, check create, find, inspect, edit, correct, remove, restore and the effect on other screens. Exercise empty, missing, duplicate, failed and conflicting saves. Include keyboard and narrow-screen use, a second account for sharing, and reload after saves. Evaluate filtering, sorting, duplication and bulk actions where useful. Mark outcomes as verified, gap, planned, deliberately excluded or untested. Record evidence and unresolved decisions. A checklist does not authorize new scope.

This pass did not exhaustively exercise empty accounts, error recovery, keyboard navigation, real phones, production PostgreSQL or NAS behavior. Keep existing 02A changes, 04 wording, 04C measurements and later integrations separate.
