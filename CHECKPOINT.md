# Optimistic workout drag-and-drop reorder ready for NAS · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release is `1c2dbb0`.

Added optimistic `pending` order hold in `web/features/agenda/BlockPlan.tsx`:
- Keyed by `stepsSig = steps.map((s) => s.key).join("|")`, so dropped rows stay immediately in their new order with zero 1-frame snap while `save(...)` is in flight.
- Automatically yields to server `steps` once `stepsSig` changes, and clears cleanly if `save` fails.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`766,517 / 768,000`; `275,427 / 276,000` gzip; first load `311,855 / 312,000`; gzip `102,587 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed).

Remaining: NAS deploy from release bundle; device `.p12` certs; parked NAS warning emails and Google Calendar.
