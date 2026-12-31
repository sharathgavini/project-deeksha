# Handoff for any coding assistant

For a model or person who knows nothing about earlier conversations. This page holds what changes slowly. What is happening now is in [CHECKPOINT.md](../CHECKPOINT.md), which wins where the two differ. The Git log has the history.

## The product in short

A private planner for one household of two people: today's agenda, planning, career, learning, health, food and meals, progress, life and content. One Node 24 process serves a React app and a JSON API, with PostgreSQL behind it. It runs on the owner's TrueNAS server and is used mostly on an iPhone.

## First ten minutes

1. Run `git fetch` and `git status -sb`. Work continues on branch `claude/peaceful-ride-mzj0vh`. `main` is older. Several assistants work in turns, so pull first. Leave changes you did not make alone and ask about them.
2. Run `npm run checkpoint`. Read [AGENTS.md](../AGENTS.md), then the row of the active slice in [BUILD.md](BUILD.md) and only its sections in [SCOPE.md](../SCOPE.md).
3. Run `npm ci` and `npm run build`. `npm run demo -- --sample` starts two made-up accounts and prints how to sign in.
4. Before changing code read [ENGINEERING.md](ENGINEERING.md) and [ARCHITECTURE.md](ARCHITECTURE.md). For a screen also [DESIGN.md](DESIGN.md), for tests [TESTING.md](TESTING.md).

## What the owner decides

- Every push needs the owner's yes, for that push only. The repository is public. Check the diff first for passwords, addresses, health readings and titles of the owner's own entries.
- Every deployment too. The owner installs on the NAS themselves. Prepare one folder with DEPLOY.txt and a file to double-click ([NAS.md](NAS.md)), and never ask for a password, key or account list.
- New features, changes to scope and deleting data or accounts. Audit findings stay in the backlog until the owner names them.
- Do not touch the Git stash named OPS-02.

## How the owner wants it

- Write a new request into SCOPE.md and CHECKPOINT.md before coding, and keep both current while working.
- Answers are short and in plain words. Usage is limited, so avoid long runs and repeated test suites.
- No em dash anywhere, in the app or its documents. A test checks this.
- A missing value is told in words in its own place. It is never zero and never left out.
- Common actions stand where they are used, not under More options. Only the tapped button changes its look.
- Learning uses only the agreed list in `web/features/learn/interview.ts`. Do not invent topics, workouts or a gym split.
- Try every screen change at 375 px wide and show the owner a picture with made-up records.

## Checks

| Command | When |
| --- | --- |
| `npm run check` | Always: format, lint, types, structure (`scripts/structure.ts`) |
| `npm test` | Always: unit and integration tests, about 380 |
| `npm run test:e2e` | After a change on screen, 196 scenarios |
| `npm run check:bundle` | After a build. Raise a limit only with the reason in [DECISIONS.md](DECISIONS.md) |

On Windows, Playwright launches Microsoft Edge (`channel: "msedge"`). A single timeout under parallel load is worth one rerun on its own before calling it a defect.

## Layout and recent architecture

- Backend is grouped under `src/db`, `src/health`, `src/media`, `src/planning` (including `weekly/`), `src/auth`, `src/household`, `src/archive`, `src/mcp`, and `src/contracts`. `src/importGarmin.ts` stays at top-level `src/` because the NAS host job calls it directly. Structure rules are enforced by `scripts/structure.ts`.
- **Today** splits into `Agenda` (muted completed checks, `X done · Show` collapse when 4+ entries and 2+ done), a dedicated **`Daily`** card (Water in litres with droplet icon, `+100 ml` / `+200 ml`, transient `Undo`; `Supplements & meds` with custom dose-form icons, `Supplement` / `Medicine` selector, row-level `+ Add`, auto-collapse when all done), and **`Meals`** (with quiet `Recent:` quick log).
- **Shell & Planner:** `Inbox` hides `0` (pill badge only when `> 0`), crisp SVG `More` chevron, borderless `+ Quick capture`. `Planner` tucks templates/routines/`+ Office block` behind **`Templates ▾`**, shows a **`Work template`** hint only on empty days, and keeps `Unscheduled` collapsed.
- **Create drawer:** opens immediately with full content details (no `Show everything` gate), pinning the active step once at the top when opened from Today.
- **Garmin in Progress & Health:** `garminCycling` (read-only, up to 400 days, optional `sport: "cycling" | "strength"`) feeds **Progress → Cycling** (`1M · 8W · 3M · 6M · 12M`, clickable points, `Last recorded` fallback), **Health → Rides**, and **Health → Gym** (`Synced gym sessions`). Manual `ride` records and Deeksha-logged exercises stay the source of truth per day.

## Where things run

- **PC:** the owner's Windows PC builds the image with Docker Desktop. Release folders lie outside Git.
- **NAS:** the app and its database run in Docker Compose with tight memory limits ([NAS.md](NAS.md)). Backups run every night. Installing, going back and restoring are in [PRIVATE_LAUNCH.md](PRIVATE_LAUNCH.md).
- **Access:** the public address admits only phones with a client certificate. Keep that gate on whenever real data is there.
- **Garmin:** a separate service on the same NAS collects the data. A host job copies summaries into Deeksha ([GARMIN.md](GARMIN.md)). A new app version does not replace that job's scripts.

## Before you stop

Update CHECKPOINT.md (under 350 words) and the handoff line in CLAUDE.md: what changed, what was tested, what was not, what is next. Separate what you saw from what the owner reported and from what is assumed. Commit, and say whether it is pushed.
