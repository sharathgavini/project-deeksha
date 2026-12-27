# Tests

| Folder | What it covers | Needs |
| --- | --- | --- |
| `tests/unit` | Rules without a server or a screen: contracts, calculations, planning, state transitions | Nothing |
| `tests/integration` | The server over HTTP and the statements against an in-memory database, plus the sample demo | Nothing |
| `tests/e2e` | People using the built app in a browser | Edge on Windows, Chromium on Linux |
| `tests/fixtures` | Made-up records. Never real data | |
| `tests/helpers` | Starting a server, a database, a browser and a signed-in person | |

## Commands

- `npm test` runs unit and integration tests. It needs no browser.
- `npm run test:e2e` builds the app and runs every browser scenario.
- `node --test tests/e2e/week.test.ts` runs one file. Build first.
- `TEST_DAY=2026-12-31` runs the browser scenarios on another day. The default is a fixed Wednesday, so results do not depend on when they run.
- `TEST_DATABASE_URL=postgres://...` runs what starts a server on a real PostgreSQL, with a new database for each server that is dropped at the end. The tests need the right to create databases. Never point it at real data.
- `UI_EVIDENCE=.git/evidence` keeps the pictures that the scenarios take.

## Rules

1. A scenario starts with `openApp(t, seed)`. It gets its own account and browser context. A file shares one server and one browser, which are closed at the end.
2. Seed what the scenario needs over the API. Use the screen for what it tests.
3. Wait for something a person can see or for a request. Never sleep.
4. The name says what must stay true.
5. An error on the page fails the scenario, also when every assertion passes.
6. A test file ends in `.test.ts` and lives in one of the three test folders. `tests/unit/discovery.test.ts` fails otherwise.
7. A fixed defect gets a test that fails without the fix.

## History

- `integration/accuracy` and `unit/historyFigures` compare figures from bounded data with the same figures from complete data and with numbers from before ENG-07.
- `integration/history` covers pages, limits, owners and cursors, and how fast five years answer before PostgreSQL has statistics. `integration/export` covers the file.
- `integration/afterEviction` saves from an old screen, closes it, and compares the page with a fresh read.
- `unit/historyStore` lets answers arrive in any order. `e2e/history` does the same with a real page.
- `tests/fixtures/years.ts` makes years of use from a seed. `tests/fixtures/historyEdges.ts` holds the days on which windows go wrong.
- `node scripts/benchmark.ts` measures the server under the limits of `compose.yaml`. The limits need Linux with cgroup v1, root and PostgreSQL 16. It is not part of `npm run verify`.

## Removing entries and the days shown

- `unit/removal` holds the rules: what is unfinished or unscheduled, what a stopped routine changes, and that no figure counts a removed entry while its logs stay.
- `e2e/removal` removes, undoes and restores on a phone, meets a change from another device, and moves the clock over midnight with and without a form open.
- `integration/planner` runs the statements of the server from before FIX-02 on the new table, as after a rollback.
- `e2e/dailyUse` is an ordinary week of two people, with every figure in Progress checked, both exports searched for the other person's words, and the database opened again by a new server.
- Planner shows seven days. A scenario that looks for an entry of another week picks that day first.

## Two people at once, and no one else

- `integration/concurrency` lets devices and people act at the same moment. PGlite runs statements one after another, so three races show only with `TEST_DATABASE_URL`. They are marked as todo there until they are fixed. Take the mark away with the fix.
- `integration/isolation` reads the requests from `src/contracts` and `src/app.ts` and fails when one has no case.
- `e2e/secondWeek` uses two devices, no connection, a session that ended, an old log put right and New Year.

## Where the old browser test went

Until ENG-05 one callback in `tests/main.test.ts` (2,884 lines at 431306e) held every browser scenario, and each step needed the ones before it. Line numbers refer to that version.

| Old lines | Scenario | Now |
| --- | --- | --- |
| 1-104 | Regenerating a workday, template keys | `unit/planner` |
| 105-316 | Accounts, imports, links, private uploads, quota, saves that succeed or fail together | `integration/api` |
| 317-454 | Sign-in, theme, layouts, touch targets, capture, conflict | `e2e/today`, `e2e/layout` |
| 455-640 | Learn and Career workflows, offers | `e2e/learn`, `e2e/career` |
| 641-866 | Health: nothing recorded is not zero, unknown calories | `e2e/health` |
| 867-978 | Dated plans and progress | `e2e/routines` |
| 979-1204 | Demonstrations | `e2e/demonstrations` |
| 1205-1345 | Interviews, recalls and study blocks | `e2e/interviews`, `e2e/learn` |
| 1346-1400 | Drafts that outlive another device's save | `e2e/planner` |
| 1401-1559 | Copying a week, swaps, templates | `e2e/week` |
| 1560-1905 | Training, rehab, rides, sleep, goals | `e2e/training` |
| 1906-2400 | Recipes, food, drinks, targets | `e2e/nutrition` |
| 2401-2715 and 2789-2855 | Two people sharing a week | `e2e/household` |
| 2716-2788 | Grocery taps that arrive late or out of order | `e2e/groceries` |
| 2856-2884 | An account without the demo flag | `e2e/health` |

Every other test of that version kept its name, except the Progress scenario, now "four views, a goal, a reflection and the export", and the file name check.
