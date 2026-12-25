# Deeksha handoff 01 • buildable foundation, no deployment
Branding checkpoint — web, package, session cookie, Compose and docs renamed. Today remains the day view. Browser title test passed.
Working: src/server.ts, web/main.tsx, web/plan.ts. Invite-code registration, sessions, indexed per-owner planner rows with revision checks, manual workday and three modes, quick capture, category lists, manual editing, text search, simple week counts, JSON export. Optional local title-to-category suggestion. No hosted model or scheduler.

Evidence: npm run build, BROWSER_TEST=1 npm test. Embedded PostgreSQL (PGlite) smoke test with synthetic accounts, stale writes, 375px mobile, 1320px desktop and reload. No Docker daemon, production database, NAS, third-party account, real LLM or backup restore tested.

Active ID — UI-01 in docs/BUILD.md. Extract the existing Today shell and tokens from web/main.tsx and web/style.css. Keep web/plan.ts behaviour intact. Start with tests/main.ts. UI-02 through UI-04 are pending. No reference screen approved yet.

UI budget — 0 of 2 optional hosted design requests logged since this plan revision. Manual log only. Earlier credit usage unknown. No paid fallback.

NAS revision — compose.yaml, src, web, tests, scripts, docs/NAS.md and README. Build and three tests passed including Chromium, migration, isolated updates and stale-write checks. Verify live limits and shared disk latency on the NAS. Full reads still need pagination before large imports.

Queued planner regression after UI-04 — slice 02. Start in web/plan.ts and tests/main.ts with a failing test for preserving an explicitly moved workday item when regenerating its original date. Add a stable occurrence key. Never shift appointments automatically.

Open: personal-session isolation beyond two-account smoke test, reusable invitation code needs revocation and per-user invitations, draft conflict recovery, deployment hardening. Categories currently use generic entries. Specialized modules and external integrations remain pending. Demo resets on stop. Do not move real family data yet.
