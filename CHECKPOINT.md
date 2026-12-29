# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Built-in OAuth cross-site fixes:** Fixed all three defects from `6f1e517` on `claude/peaceful-ride-mzj0vh`:
1. `SameSite=Strict` cookie preserved: cross-site `GET /oauth/authorize` without session shows a same-site **Continue** link (`continue=1`); if still signed out, links to `/?return=/oauth/authorize?...` (checked strictly in `web/app/App.tsx` and `src/app.ts`) so sign-in returns intact without looping.
2. Consent page sends `Referrer-Policy: same-origin` (only on that page) so form POST sends real `Origin`, never `null`.
3. `GET /mcp` returns `405` with `Allow: POST`.
4. `docs/WEEKLY_MCP.md` corrected: Cloudflare rule must be **FIRST**, action **Skip**, with only **All remaining custom rules** ticked.

**Verified locally:** `npm run check`, `npm run build`, `tests/integration/builtinOauth.test.ts` (2 passed), `tests/e2e/oauth.test.ts` (2 passed from cross-site `localhost` to `127.0.0.1` for Allow, Cancel, and signed-out flows with real `SameSite=Strict` cookie and `Origin`). Full `npm run test:e2e`: 185/186 passed; single load timeout in `dailyFixes.test.ts` passed 8/8 on solo rerun.

**NAS app:** 8455245 (Health layouts), per owner. New release bundle built under `D:\deeksha-release\<commit>` (not installed).

**Garmin:** reader f26e67c installed and bound; 44 of 59 weeks imported. Schedule and backfill unconfirmed.

**Next:** Owner installs the new release bundle on the NAS, applies the Cloudflare rule first in the list, and tests live ChatGPT/Claude connections.
