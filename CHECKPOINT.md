# Inline workout reorder, tappable demo cards, and 24 exercise animations · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Live NAS release is `58a5f7b`, docs commit `a5044d2` pushed. Local commits `278ae07`, `2b93cd3`, `256c1a9`, and this commit are not pushed or deployed yet.

Implemented all three workout UX requests:
- **Inline `↑` / `↓` reorder on active workouts** (`web/features/agenda/BlockPlan.tsx`): each exercise row now has `Move <title> up` / `down` buttons so users can swap `A, B` to `B, A` directly inside the active workout drawer without opening `Edit workout`.
- **Tappable demo card instead of `Search YouTube` text** (`web/features/exercises/Demonstration.tsx`, `web/features/exercises/demonstration.css`): removed the `Search YouTube` link completely and wrapped the animated demo card (or minimal play-icon card when no demo exists) in the YouTube search link (`aria-label="Search YouTube: <title>"`).
- **24 exercise animations** (`web/features/exercises/moves.ts`): added regex and `exactNames` mappings so all 24 requested exercises automatically match built-in animations (`24/24` verified).

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything` ceiling to `766,000`. Updated `tests/e2e/demonstrations.test.ts` and `tests/e2e/workoutDemos.test.ts`.

Verified locally: `24/24` exercise animation check passed, `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`764,140 / 766,000`; `274,435 / 275,000` gzip; first load `311,855 / 312,000`; gzip `102,598 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed; `rehab.png` visually inspected).

Remaining: push/release decision for `278ae07..HEAD`; device `.p12` certs; parked NAS warning emails and Google Calendar.
