# Deeksha handoff 01 • buildable foundation, no deployment
Branding checkpoint — web, package, session cookie, Compose and docs renamed. Today remains the day view. Browser title test passed.
Working: src/server.ts, web/main.tsx, web/plan.ts. Invite-code registration, sessions, isolated per-owner JSON documents with revision checks, manual workday and three modes, quick capture, category lists, manual editing, text search, simple week counts, JSON export. Optional local title-to-category suggestion. No hosted model or scheduler.

Evidence: npm run build, BROWSER_TEST=1 npm test. Embedded PostgreSQL (PGlite) smoke test with synthetic accounts, stale writes, 375px mobile, 1320px desktop and reload. No Docker daemon, production database, NAS, third-party account, real LLM or backup restore tested.

Next: slice 02 in docs/BUILD.md. Start in web/plan.ts and tests/main.ts with a failing test for preserving an explicitly moved workday item when regenerating its original date. Add a stable occurrence key. Never shift appointments automatically.

Open: personal-session isolation beyond two-account smoke test, reusable invitation code needs revocation and per-user invitations, draft conflict recovery, deployment hardening. Categories currently use generic entries. Specialized modules and external integrations remain pending. Demo resets on stop. Do not move real family data yet.
