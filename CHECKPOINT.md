# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Built-in OAuth for `/mcp`:** Committed locally on `claude/peaceful-ride-mzj0vh` (not deployed). No outside provider. Sliding-window rate limits in `src/oauth.ts` ignore spoofable headers (`cf-connecting-ip` removed) and enforce global + socket caps on `/oauth/register` (20/min) and `/oauth/token` (60/min), plus expanded negative/isolation tests in `tests/integration/builtinOauth.test.ts`.

- **Audit of `8ddd34e` test changes:** Nothing weakened. `schema.test.ts` added `oauthSchema` to additive `IF NOT EXISTS` tables (`schema_version` stays `1`). `isolation.test.ts` added the 6 OAuth paths, updated `/.well-known/oauth-protected-resource/mcp` from `403` to `200` (now built-in), checked `/.well-known/oauth-authorization-server` (`200`), and checked unauthenticated `/oauth/authorize` without client (`400`).
- **Rollback compatibility:** Version `8455245` can still start after this database change. `oauthSchema` is additive (`IF NOT EXISTS`) in `additions`, not `schemaSteps`, so `8455245` ignores the new tables and `schema_version` stays `1`.
- **Verified locally:** `npm run check` (format, lint, types, 287 files / 0 structure problems), both `builtinOauth.test.ts` tests (lookalike callbacks, code replay, expired token, refresh reuse revoking rotated access token, CSRF/Origin/frame-ancestors, second user sees nothing and cannot disconnect, 429 rate limit, one-day draft lifecycle), and full `npm run test:e2e`: **184 passed, 0 failed** on Windows (both known Linux failures from `docs/HANDOFF.md` passed here).
- **375 px screenshots captured:** consent screen and Connected apps list with synthetic data.

**On hold by the owner:** release review and deployment. No push without owner approval.

**NAS app:** 8455245 (Health layouts), per owner. Newer and not installed: f122511, 02a5d68, 8ddd34e, and this commit.

**Next:** Owner reviews locally; after approval, push, deploy, apply the documented Cloudflare rule, and test live ChatGPT/Claude connections.
