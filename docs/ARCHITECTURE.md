# Deeksha architecture

How the code is arranged today and the rules that keep it that way. Reasons are in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md), the audit that led here is in [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md), and open findings are in [AUDIT_STATUS.md](AUDIT_STATUS.md).

## The whole picture

One Node process serves the built React app and a small JSON API. In memory it keeps only recent attempts to sign in or join a household, and whether an upload is running. PostgreSQL holds everything, uploads included.

```mermaid
flowchart TD
  Screen["Screens in web/features"] --> Account["useAccount in web/app"]
  Account -->|"POST JSON"| App["src/app.ts: origin, session, size"]
  App -->|owner| Planner["/save · planner.ts"]
  App -->|owner| Records["/track, /import · records.ts"]
  App -->|"owner, then membership"| Household["/home, /share, /tick · household.ts"]
  App -->|request| Media["/media · media.ts, checks the session"]
  App --> Accounts["/join, /login, /logout · accounts.ts"]
  Planner --> DB[(PostgreSQL)]
  Records --> DB
  Household --> DB
  Media --> DB
  Accounts --> DB
  App -->|"/read"| Account
```

## Folders

| Folder | Owns | May import |
| --- | --- | --- |
| `src/contracts/` | The shape of every record, request and answer, and the check for it. Used on both sides | Nothing else |
| `src/` | Requests, access rules and SQL. `app.ts` handles a request, each area returns a status and a body, `server.ts` only starts things | `src/contracts` |
| `web/shared/` | Dates, record lookups and small rules that several areas use | `src/contracts` |
| `web/ui/` | Drawer, forms, tables and Ember styles that know no feature | `web/shared`, `src/contracts` |
| `web/features/<area>/` | The screens, rules and styles of one area | The three above, and the features after it in the list below |
| `web/app/` | Signing in, navigation, and the one copy of what the server holds | Everything in `web` |
| `scripts/` | Demo, checkpoint, checks, and measurements for the NAS | Everything |
| `tests/` | See [TESTING.md](TESTING.md) | Everything |

The order of the features: week, agenda, career, progress, health, food, household, nutrition, exercises, learn, planner. `scripts/structure.ts` holds this list, and `npm run check` fails on an import against it, on a circle and on a feature without a place.

## Adding to it

- **A field on a record.** Add it to the type in `src/contracts`. The compiler then asks for its check, and `tests/unit/records.test.ts` for a sample. Records saved before must still pass, so a new field is optional.
- **A kind of record.** Its type and check go in the contracts of its area, and its parent in `parents` in `src/contracts/records.ts`. It needs no table or route: `/track` saves every kind.
- **A request.** Add its types to `src/contracts/api.ts` and a handler to the area's routes. The handler receives the owner and never reads one from the body. Pages that are already open still send the old form.
- **A feature.** A folder in `web/features` and a place in `scripts/structure.ts`. Load its screen with `lazy` in `web/app/Workspace.tsx`, unless Today needs it.
- **A rule that two screens show.** One named function in the area that owns it, tested with plain inputs.

## Who decides

| Change | Decided by | Must stay true |
| --- | --- | --- |
| Save entries or private records | The account's revision (`users.rev`) | All or nothing. A save built on an older revision is refused with 409. |
| Edit a shared meal or template | The household's revision (`households.rev`) and membership | Compared with the meal as it was when the form opened. The draft stays through a conflict. |
| Tick a grocery line | Household membership, and the order of taps from one page (`tick_order`) | Never conflicts with planning. Two people can tick at once. |
| Log a step of a routine | The account, as a private record of a dated plan | Its date changes only when the date is edited. Replacing the plan leaves the work in place, and a block counts as one session a day. |
| Log a portion of a shared meal | The account, as a private record that points to the meal | Moving or changing the meal leaves the log alone. |
| Upload a file | The account's limit | Private to its owner. Someone else's file looks like a missing one. |

## What runs where

- The app and the database each get 0.50 CPU, with 256 MiB and 384 MiB ([compose.yaml](../compose.yaml)). No other service, queue or cache.
- Only the shared week and the grocery list poll, every five seconds, while visible and with no form open.
- Node runs the TypeScript in `src` directly. The image contains `src`, the built app and the runtime packages. Nothing in `src` may import from `web` or `scripts`, which are not in the image.
- `npm run check:bundle` limits what a phone downloads.

## Glossary

Stored names stay. This maps them to what people see.

| Word | Meanings |
| --- | --- |
| Goal | A planner entry of kind `goal`, a training goal (`goal` record), a Progress goal (`milestone` record) |
| Progress | The screen, and the record of one logged exercise step (`progress`) |
| Plan | The dated copy of a routine on a block (`plan`). A planned meal is `meal` when private and `dish` when shared. |
| Template | A day of blocks in the planner, or a day or week of shared meals |
| `logsOf` | Recall logs in `learn`, food logs in `nutrition` |

