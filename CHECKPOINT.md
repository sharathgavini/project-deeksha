# 7d800bb live on NAS · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. `7d800bb` is pushed to origin, built in `D:\deeksha-release\7d800bb` (`sha256:5c5c85d7732172dc979b088e376b07040dfb0ff3eac1ef9e944e2016c1c33f3c`), and confirmed deployed on TrueNAS.

Live on this release:
- All 16 requested audit fixes (`19791d7` through `a31d60e`), reviewed with no backend security/isolation defects found.
- `cd12cee`: raised `historyLoader.ts` `unused` scope cache from `3` to `5` to prevent `F22` search from evicting cached day views.
- `7d800bb`: fixed `saveEntries` dropping `POST /share` inside `run()`, added two-account shared-event e2e (`tests/e2e/sharedEvents.test.ts`), added synthetic CMS AES-256-GCM photo backup/restore test (`tests/integration/photoBackup.test.ts`), and added phased backend restructuring plan (`docs/RESTRUCTURING.md`).

Garmin confirmed on TrueNAS:
- Cron job `id: 2` enabled, daily at `07:30` NAS local time (`bash /mnt/scg_pool_1/apps/deeksha/garmin-job/garmin.sh sync`).
- 2026 gap fills completed: `2026-06-17` to `2026-08-22` (67 days, 46 activities) and `2026-11-17` to `2026-11-29` (13 days, 11 activities).

Latest local verification at `7d800bb`: `npm run check` (300 files, 0 structure problems), `npm run build`, `npm run check:bundle` (736,298 / 740,000; 265,684 / 268,000 gzip), `historyStore.test.ts` (15/15), `photoBackup.test.ts` passed, `sharedEvents.test.ts` passed, full `npm run test:e2e` (192/194; `refresh.test.ts:102` passed on rerun; `garmin.test.ts:42` had a pre-existing ~1.4 px tab `y` diff during transition).

Still pending or parked: real owner-key photo restore drill on NAS, executing `docs/RESTRUCTURING.md` when ready, NAS warning emails (parked), and Google Calendar (parked).
