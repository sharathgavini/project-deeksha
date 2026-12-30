# Release 58a5f7b live on NAS, HANDOFF refreshed · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Release `58a5f7b` (`D:\deeksha-release\58a5f7b`) is pushed and deployed to TrueNAS (confirmed by owner).

This commit updates `docs/HANDOFF.md` to match the restructured `src/<domain>/` layout, Windows Edge Playwright note, updated test counts (`379` unit/integration, `196` e2e), and the current Today/Shell/Planner/Create/Progress/Health architecture.

Previously verified at `58a5f7b`: `npm run check` clean, `npm run build` clean, `npm run check:bundle` passed (`760,453 / 762,000`; `273,313 / 274,000` gzip; first load `311,166 / 312,000`; gzip `102,475 / 102,500`; largest screen `37,278 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), and full `npm run test:e2e` (`194/196` parallel + `15/15` rerun on `dishes.test.ts` and `refresh.test.ts`).

Remaining: push this docs-only commit when ready; next screen polish (`Meals`, `Health → Recovery`); device `.p12` certs; parked NAS warning emails and Google Calendar.
