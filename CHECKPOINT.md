# Create drawer shows full details immediately · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Includes Shell, Planner, Progress Garmin Cycling (`1M · 8W · 3M · 6M · 12M`), and the updated `ContentDetails` drawer.

Fixed `web/features/create/ContentDetails.tsx`:
- Removed the `Show everything` gate so opening any content step from Today immediately displays the full item details (`Stage`, `Concept or hook`, `Script`, `Shot list`, `Location`, `Gear`, `Caption`, `References`, `Sessions`, `Posts`).
- Kept the active clicked step (`Mark done` / `Edit or move` / `Remove`) pinned in `.focused` at the top and excluded it from the `Sessions`/`Posts` list below to prevent duplicates.
- Updated `tests/e2e/create.test.ts` (removed the obsolete `Show everything` click).

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`757,805 / 760,000`; `272,353 / 273,000` gzip; first load `311,061 / 312,000`; gzip `102,435 / 102,500`; largest screen `36,085 / 45,000`), and `tests/e2e/create.test.ts` (`7/7` passed).

Remaining: NAS deploy from release bundle; device `.p12` certs; parked NAS warning emails and Google Calendar.
