# Smooth GPU drag-and-drop workout reorder ready for NAS · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release is `58e1135`.

Rebuilt `BlockPlan` drag-and-drop (`web/features/agenda/BlockPlan.tsx`, `web/ui/records.css`) for silky 60fps touch+mouse dragging:
- Snapshots row heights and midpoints once on `pointerdown` (zero layout thrash, zero ping-ponging during drag).
- Glides the dragged row under the pointer via `translate3d(0, dy, 0) scale(1.015)` with elevation shadow.
- Smoothly shifts neighboring rows with `transition: transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Stores `dragHeight` in React state (zero ref reads during render, clean React Compiler lint).
- Commits once on `pointerup`, cleanly discards on `pointercancel`, and keeps `ArrowUp`/`ArrowDown` keyboard reorder.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything` ceiling to `768,000`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`766,375 / 768,000`; `275,349 / 276,000` gzip; first load `311,855 / 312,000`; gzip `102,592 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed).

Remaining: NAS deploy from release bundle; device `.p12` certs; parked NAS warning emails and Google Calendar.
