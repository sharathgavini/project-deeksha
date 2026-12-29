# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Built-in OAuth for `/mcp`:** Implemented locally on branch `claude/peaceful-ride-mzj0vh` (not pushed, not deployed). No outside provider needed. Paths: `src/{oauth,app,access,schema}.ts`, `src/contracts/access.ts`, `web/app/Access.tsx`, `docs/WEEKLY_MCP.md`, `SCOPE.md`, `tests/integration/{builtinOauth,isolation,schema}.test.ts`.

- Discovery (`/.well-known/oauth-protected-resource`, `/mcp`, `/.well-known/oauth-authorization-server`), dynamic client registration (`/oauth/register`), PKCE `S256` auth code (`/oauth/authorize` consent screen), 15-minute access tokens, rotating refresh tokens with reuse detection (`/oauth/token`), and revocation (`/oauth/revoke`).
- Official ChatGPT and Claude callback allowlist only. Consent screen grants `planning` access only behind the mTLS gate.
- Reuses existing `access_keys` planning grants, draft review, approval, and undo. Connected apps with **Disconnect** added under **More > Access**.
- Cloudflare bypass rule documented in `docs/WEEKLY_MCP.md` (Cloudflare untouched).

**Verified locally:** `npm run check` (format, lint, types, 287 files / 0 structure problems), `npm run build`, `npm run check:bundle`. Unit/integration suite: 360 passed, 3 skipped, then `isolation.test.ts` and `schema.test.ts` updated and passed (6 passed, 1 skipped). `builtinOauth.test.ts` verified discovery, callbacks, PKCE, refresh rotation/reuse, revocation, Disconnect, and one-day draft preview/reject/approve/undo leaving other days untouched. `tests/e2e/access.test.ts` passed at 390 and 1280. Full `npm run test:e2e`, live ChatGPT/Claude clients, and NAS deployment not run.

**On hold by the owner:** release review and deployment. No push without owner approval.

**NAS app:** 8455245 (Health layouts), per owner. Newer and not installed: f122511, 02a5d68, and this commit.

**Garmin:** reader f26e67c installed and bound; 44 of 59 weeks imported. Schedule and backfill unconfirmed.

**Next:** Owner reviews locally; after approval, push, deploy, apply the documented Cloudflare rule, and test ChatGPT and Claude connections.
