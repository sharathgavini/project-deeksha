# Touch+mouse drag handle reorder for active workouts complete locally · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Live NAS release is `58a5f7b`, docs commit `a5044d2` pushed. Local commits `278ae07..HEAD` are not pushed or deployed yet.

Replaced the `↑` / `↓` buttons in `web/features/agenda/BlockPlan.tsx` and `web/ui/records.css` with a subtle 6-dot grip drag handle (`⋮⋮`):
- Supports smooth touch and mouse drag-and-drop via Pointer Events (`setPointerCapture`, `touch-action: none`) with live row preview and one save on release.
- Supports `ArrowUp` / `ArrowDown` keyboard reordering when the handle is focused.
- Preserves tappable animated demo cards (opening YouTube search directly) and `Copy summary` for logged workouts.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything, compressed` ceiling to `276,000`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`765,736 / 766,000`; `275,062 / 276,000` gzip; first load `311,855 / 312,000`; gzip `102,590 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed; `rehab.png` visually inspected).

Remaining: push/release decision for `278ae07..HEAD`; device `.p12` certs; parked NAS warning emails and Google Calendar.
