# Deeksha handoff - private launch rehearsal in progress

Branch claude/peaceful-ride-mzj0vh. Pushed through c48edc7. Review complete, R1 fixed. Continue private launch with synthetic data. No real records, merge or deployment yet.

Current iteration: scripts/nas-check.ts, tests/unit/nasCheck.test.ts, docs/NAS.md and handoffs. A container restart used to print a warning value but pass. Regression proved a false pass before the fix. The check now requires zero restarts for both containers.

Windows npm run verify passed. 234 unit/integration passed, Windows SIGTERM skipped, 91 Edge passed. Local PostgreSQL 17 drill through the app on loopback with two synthetic accounts passed after restart and after starting a separate cold copy. Both private entries and household membership verified. Database stopped. This was not a pg_dump restore. Older disposable sample demo on port 3000 gave 43.7 ms p95 over 30 local reads. No NAS performance conclusions.

Next: updated image build and synthetic rehearsal per docs/PRIVATE_LAUNCH.md. Docker unavailable here, NAS host and proxy unspecified. Verify NAS limits alongside Immich, HTTPS on both phones, nightly backups and off-host restore before real use. Keep Ember, NAS limits and zero hosted UI allowance. Initial compressed bundle has 22 bytes spare.

Hold R2–R14, F10, 04C, 05, 04 wording and 02A changes. Gym/Rehab demonstrations remain pending YouTube-only links/search, optional built-ins with explicit confirmation and preserved cues, existing data and recipe media. Unconfirmed weeks vanish on reload. Set destination modes before copying. Closing and recreating a form after a timeout can duplicate records (R9).
