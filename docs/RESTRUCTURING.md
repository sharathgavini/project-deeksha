# Repository Restructuring Plan

Written 30 December 2026 as a phased, low-risk plan. Do not execute this as one broad rewrite. Move one bounded module per commit while keeping `npm run check`, `npm run build`, `npm test`, and `npm run test:e2e` green.

## Current State

- `src/` has 36 flat `.ts` files plus `src/contracts/` and `src/weekly/`.
- `web/` is already cleanly organized into `app/`, `shared/`, `ui/`, and 13 feature folders under `web/features/`.
- `scripts/structure.ts` already enforces one-way layering across `src/contracts`, `src`, `web/shared`, `web/ui`, `web/features/*`, and `web/app`, with zero structure problems and zero circular imports.

## Target Backend Layout

Group the 36 flat files in `src/` by domain responsibility while keeping `src/server.ts`, `src/app.ts`, and `src/contracts/` unchanged as the top-level entrypoints and shared contract boundary:

```text
src/
  server.ts             HTTP process entrypoint
  app.ts                Route wiring and request lifecycle
  config.ts             Environment parsing
  http.ts               Low-level HTTP helpers, headers, cookies
  log.ts                Structured logging
  contracts/            Shared API and domain types (unchanged)
  db/
    database.ts         Pool and transaction helpers
    schema.ts           Schema initialization and migrations
    rows.ts             Row mapping helpers
  auth/
    account.ts          Session and user lookup
    accounts.ts         Account creation and lookup
    accountSettings.ts  Password, sessions, account removal
    access.ts           Access keys and scopes
    attempts.ts         Rate limiting
    oauth.ts            Built-in OAuth 2.1 for /mcp
    planningAuth.ts     Hosted/bearer planning auth
  planning/
    planner.ts          Blocks, entries, moves, plans
    entryLimits.ts      Field length bounds
    dates.ts            IST date helpers
    history.ts          Paged history reads
    selections.ts       Search and filtered queries
    suggest.ts          Planning suggestions
    purge.ts            Permanent entry deletion
    records.ts          Private structured records
    calendar.ts         Calendar mapping
    weekly/             Weekly MCP draft review, approval, undo (moved from src/weekly/)
  household/
    household.ts        Shared meals, groceries, shared events
  health/
    garmin.ts           Garmin reads
    importGarmin.ts     Garmin archive importer
    exerciseHistory.ts  Exercise lookups
  media/
    photos.ts           Photo storage and retrieval
    jpeg.ts             JPEG validation/stripping
    media.ts            Media uploads
    mediaInspect.ts     Media inspection
  archive/
    export.ts           Account export
    portable.ts         Version 2 portable archive
    restore.ts          Archive validation and restore
  mcp/
    mcp.ts              MCP transport and tool dispatch
```

## Execution Order

1. **Extend `scripts/structure.ts` first.** Allow `src/<group>` subfolders and enforce one-way rules (for example, `src/db` and `src/contracts` cannot import feature domains; `src/auth` cannot import `src/health` or `src/media`).
2. **Move `src/db/` and `src/auth/`** in one commit using `git mv`, updating imports and `scripts/structure.ts`.
3. **Move `src/media/`, `src/health/`, `src/archive/`** in one commit each (small, self-contained domains).
4. **Move `src/household/`, `src/planning/` (including `src/weekly/`), and `src/mcp/`** last because they have the most cross-references.
5. **Keep `web/` untouched** except for `web/app/` if any backend-shared type import paths move. Its existing feature layout already follows best practice.
6. **Add `src/README.md` or update `docs/ARCHITECTURE.md`** with the new folder map once the moves land.

## Guardrails

- Pure file moves only per PR/commit; no behavior changes mixed with moves.
- Update Dockerfiles, `scripts/nas/bundle.ts`, and `tsconfig.json` paths if any entrypoint path changes (none do in this plan).
- Run `npm run check`, `npm run build`, `npm test`, and `npm run test:e2e` after each move commit.
- Never rename exported API routes, database tables, or backup script paths as part of restructuring.
