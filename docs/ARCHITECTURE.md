# Deeksha architecture

How the code is arranged today and the rules that keep it that way. Reasons are in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md), the audit that led here is in [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md), and open findings are in [AUDIT_STATUS.md](AUDIT_STATUS.md).

## The whole picture

One Node process serves the built React app and a small JSON API. In memory it keeps only recent attempts to sign in or join a household, and how many uploads are running. PostgreSQL holds everything, uploads included.

```mermaid
flowchart TD
  Screen["Screens in web/features"] --> Account["useAccount in web/app"]
  Account -->|"POST JSON"| App["src/app.ts: origin, session, size"]
  App -->|owner| Planner["/save · planner.ts"]
  App -->|owner| Records["/track, /import · records.ts"]
  App -->|"owner, then membership"| Household["/home, /share, /tick · household.ts"]
  App -->|request| Media["/media · media.ts, checks the session"]
  App -->|request| Photos["/photo · photos.ts, checks the session"]
  App --> Accounts["/join, /login, /logout · accounts.ts"]
  Planner --> DB[(PostgreSQL)]
  Records --> DB
  Household --> DB
  Media --> DB
  Photos --> DB
  Accounts --> DB
  App -->|"/read, /history"| History["account.ts, history.ts, exerciseHistory.ts"]
  App -->|"GET /export?account=id"| Export["export.ts"]
  History --> DB
  Export --> DB
  App -->|"rows and figures"| Account
```

## Folders

| Folder                 | Owns                                                                                                                                                                  | May import                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `src/contracts/`       | The shape of every record, request and answer, and the check for it. Used on both sides                                                                               | Nothing else                                                 |
| `src/`                 | Requests, access rules and SQL. `app.ts` handles a request, each area returns a status and a body, `server.ts` only starts things                                     | `src/contracts`                                              |
| `web/shared/`          | Dates, record lookups and small rules that several areas use                                                                                                          | `src/contracts`                                              |
| `web/ui/`              | Drawer, forms, tables and Ember styles that know no feature. `theme/` holds colours and backgrounds, `motion/` movement. Styles of one screen live beside that screen | `web/shared`, `src/contracts`                                |
| `web/features/<area>/` | The screens, rules and styles of one area                                                                                                                             | The three above, and the features after it in the list below |
| `web/app/`             | Signing in, navigation, and the one copy of what the server holds                                                                                                     | Everything in `web`                                          |
| `scripts/`             | Demo, checkpoint, checks, and measurements for the NAS                                                                                                                | Everything                                                   |
| `tests/`               | See [TESTING.md](TESTING.md)                                                                                                                                          | Everything                                                   |

The order of the features: week, agenda, create, career, progress, health, food, household, nutrition, exercises, learn, planner. `scripts/structure.ts` holds this list, and `npm run check` fails on an import against it, on a circle and on a feature without a place.

## Adding to it

- **A field on a record.** Add it to the type in `src/contracts`. The compiler then asks for its check, and `tests/unit/records.test.ts` for a sample. Records saved before must still pass, so a new field is optional.
- **A kind of record.** Its type and check go in the contracts of its area, and its parent in `parents` in `src/contracts/records.ts`. It needs no table or route: `/track` saves every kind.
- **A request.** Add its types to `src/contracts/api.ts` and a handler to the area's routes. The handler receives the owner and never reads one from the body. Pages that are already open still send the old form.
- **A feature.** A folder in `web/features` and a place in `scripts/structure.ts`. Load its screen with `lazy` in `web/app/Workspace.tsx`, unless Today needs it.
- **A rule that two screens show.** One named function in the area that owns it, tested with plain inputs.

## Who decides

| Change                          | Decided by                                                               | Must stay true                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Save entries or private records | The account's revision (`users.rev`)                                     | All or nothing. A save built on an older revision is refused with 409.                                                               |
| Remove or restore an entry      | The account's revision, like any save                                    | The row, its status and its logs stay. No list, count or plan shows it, except Removed entries.                                      |
| Edit a shared meal or template  | The household's revision (`households.rev`) and membership               | Compared with the meal as it was when the form opened. The draft stays through a conflict.                                           |
| Tick a grocery line             | Household membership, and the order of taps from one page (`tick_order`) | Never conflicts with planning. Two people can tick at once.                                                                          |
| Log a step of a routine         | The account, as a private record of a dated plan                         | Its date changes only when the date is edited. Replacing the plan leaves the work in place, and a block counts as one session a day. |
| Log a portion of a shared meal  | The account, as a private record that points to the meal                 | Moving or changing the meal leaves the log alone.                                                                                    |
| Upload a file                   | The account's limit                                                      | Private to its owner. Someone else's file looks like a missing one.                                                                  |

Four rules of Meals (04D) hold on the server, whichever program asks:

- A planned day that is over stays as it was (`findLocked` in `src/household.ts`). A repeat is one row, and its days are worked out in `web/shared/repeats.ts`. A day that was changed is a dish with the ID of the repeat and the date.
- Only the person themself sets their vegetarian days, from today on.
- A photo of food opens only for the person who logged it. A partner gets the same 404 as for one that does not exist. The photo goes for good with its log.
- When to buy an ingredient is shared (`buy`), except for the meals of one person only (`buying`, a private record). What to buy is worked out in `web/features/household/buying.ts` and never stored.

## What the page holds

The page never holds the whole history. It starts with what is in use, and a screen asks for the rest when it needs it.

| Data                                                                                                   | Comes                                                | Why                                                               |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------- |
| Entries, logs and day modes of the last eight weeks and all that is ahead                              | At the start                                         | Every screen opens here, and Progress shows eight weeks           |
| Pending tasks and goals of any day that were not removed, scheduled interviews                         | At the start                                         | They must not disappear because they are old                      |
| Topics, recipes, content with its sessions and posts, exercises, templates, targets, goals, milestones | At the start                                         | In use, not of a day. Topics grow with use, see below             |
| Earlier days                                                                                           | `period`, by area and up to 400 days                 | Whole days with everything that belongs to them                   |
| Rides, nights, symptoms, entries of an area, search                                                    | `list` and `entries`, in pages                       | Lists that can go back for years. Removed entries are one of them |
| Every log of a topic, all jobs, Create library, sessions of an exercise                                | `topic`, `career`, `create`, `exercises`, `exercise` | One subject over all years                                        |
| Earlier weeks of the household, dishes planned before                                                  | `/home` with `weeks` or `dishes`                     | A change by one person sends the other only recent weeks          |
| Everything                                                                                             | `GET /export?account=id`                             | Written while it is read, never held                              |

Rules for a change here:

- A row comes with what it needs: a log with its plan and block, an interview with its job. `src/selections.ts` decides this, and `closureOf` in `web/app/historyState.ts` follows the same rule for a row that was saved.
- A screen that looks at `records` or `items` sees the last eight weeks and what was asked for. If older rows can matter, use a hook from `web/shared/history.ts` and show `Loaded` around it.
- A figure over all years is worked out by the server. `tests/unit/historyFigures.test.ts` and `tests/integration/accuracy.test.ts` compare it with the calculation on complete data.
- A save names rows that the page does not hold (`fresh`) and the oldest revision at which it saw the others. The server then refuses what the page could not know about.
- Rows under an open form are not replaced by a refresh.
- A statement that joins many rows with many rows needs a look without statistics too. Right after an import PostgreSQL has none.

`useAccount` keeps the account, the rows of screens that are open, those of the last three that were closed and up to eight weeks of the household.

## Removed entries

Permanent deletion is a separate, confirmed action. See FIX-06 in DECISIONS.md for the revision gate, linked records and backups. The following rules apply until then.

`Item.removed` holds the day on which an entry was removed. It is not a status: a done entry that is removed is still done, and restoring it brings that back.

- The page holds removed entries of the days it holds. Their ID is what stops a template from making the block again. Use `isActive` before showing, counting or moving an entry. `web/app/Workspace.tsx` passes `active` to screens and all `items` to planning and saving.
- On the server, `openEntry` in `src/planner.ts` leaves them out, and so do the lists in `src/selections.ts`. `period` sends them, for the reason above.
- What was logged counts on. A removed block counts as a session only when something in it was done (`sessionsOf`), like a replaced plan.
- Removing a routine block for that day and all later ones also switches its slot off in the templates (`stopRoutine`). Earlier days stay.
- Nothing deletes an entry.

## What runs where

- The app and the database each get 0.50 CPU, with 256 MiB and 384 MiB ([compose.yaml](../compose.yaml)). No other service, queue or cache.
- Only the shared week and the grocery list poll, every five seconds, while visible and with no form open.
- Node runs the TypeScript in `src` directly. The image contains `src`, the built app and the runtime packages. Nothing in `src` may import from `web` or `scripts`, which are not in the image.
- `npm run check:bundle` limits what a phone downloads.

## Glossary

Stored names stay. This maps them to what people see.

| Word     | Meanings                                                                                                       |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| Goal     | A planner entry of kind `goal`, a training goal (`goal` record), a Progress goal (`milestone` record)          |
| Progress | The screen, and the record of one logged exercise step (`progress`)                                            |
| Plan     | The dated copy of a routine on a block (`plan`). A planned meal is `meal` when private and `dish` when shared. |
| Meal     | A planned private meal (`meal` record), or which meal of the day (`meal` field, `slot` for the first four)     |
| Template | A day of blocks in the planner, or a day or week of shared meals                                               |
| `logsOf` | Recall logs in `learn`, food logs in `nutrition`                                                               |
