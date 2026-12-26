# Deeksha · దీక్ష
A private household planner. Scope locked. **Working first slice, not the full release.** See SCOPE.md for commitments, CHECKPOINT.md for evidence and docs/BUILD.md for sequencing. Standalone Git repo, no Iksha dependency. The archive includes Git history.

## Run locally
Use Node 24 and npm. In the extracted repo run npm ci, npm run build and npm test. npm run verify runs every check, browser included. Start a disposable demo using npm run demo. Open http://127.0.0.1:3000 and choose Use invitation. The one-run invitation is printed in the terminal. npm run demo -- --sample also creates two accounts that share a household, filled with synthetic records, and prints their passwords. Use synthetic records, as closing the server erases demo data. Run npm run test:e2e for the browser checks (Edge on Windows, Chromium on x64 Linux). See docs/TESTING.md.

## Find your way
| Path | What is there |
| --- | --- |
| `src` | Server, SQL and the shared contracts |
| `web` | React app: `app`, `features`, `shared`, `ui` |
| `tests` | `unit`, `integration`, `e2e`, with fixtures and helpers |
| `scripts` | Demo, checkpoint, quality checks and NAS measurements |
| `docs` | [Architecture](docs/ARCHITECTURE.md), [system design](docs/SYSTEM_DESIGN.md), [standards](docs/ENGINEERING.md), [tests](docs/TESTING.md), [audit status](docs/AUDIT_STATUS.md), [NAS](docs/NAS.md) |

## Switch coding models
Open the same folder with a local or hosted coding assistant. Paste this once:

> Read AGENTS.md and run npm run checkpoint. Finish only the active ID in docs/BUILD.md. Respect the manual UI development budget. Never switch to a paid model automatically. Verify, update CHECKPOINT.md and commit before stopping. Report remaining gaps.

No AI is needed to build, run, test or checkpoint. A model switch transfers files and test evidence, never hidden model state. To experiment with an optional local model, configure LOCAL_MODEL_URL as a trusted local OpenAI-compatible base URL ending in /v1 and LOCAL_MODEL as its model ID. Docker localhost points inside the app container. Use a reachable private LAN endpoint. Only an explicit title suggestion makes a request. Inspect the suggested category and save manually. No automatic provider fallback.

## NAS staging after the build
Use a separate folder on a Docker Compose host. Build the image on your PC and load it on the NAS following [docs/NAS.md](docs/NAS.md). The default Compose file expects deeksha:local to be present. Copy .env.example to .env. Generate independent random alphanumeric DB_PASSWORD and INVITE values of 32+ characters. Set ORIGIN to the exact private HTTPS origin without a trailing slash. Configure private DNS and HTTPS reverse proxy to 127.0.0.1:8787 on the host. No public forwarding. Run docker compose config --quiet, docker compose up -d --no-build and docker compose ps. PostgreSQL persists on the named records volume. Keep the project folder name stable. Never use down -v on real data.

Create two test accounts, verify each cannot access the other, edit and reload on a second device, restart and verify persistence. Before use, test a database backup with docker compose exec -T db pg_dump -U deeksha -Fc deeksha > deeksha.dump and restore to a separate empty test database with pg_restore. Protect dumps and keep outside Git. The JSON export holds this account's planner, records and household. It leaves out uploaded files and cannot be restored yet. Production restore automation is pending. Use docs/BUILD.md gates before cutover.
