# Split kinematics math out of moves.ts · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release is `46e88ce` (`D:\deeksha-release\46e88ce`, SHA-256 `f7cf720ef37147ae6f14722e086bc3610d5b0328b12ee089f6896514fdbce84e`).

Completed:
- **Split `web/features/exercises/moves.ts`** into **`kinematics.ts`** (types `Point`, `Limb`, `Pose`, `Movement`, `Joint`; `size`; `frames`; `bandFrames`; `extent`; private joint/interpolation helpers) and `moves.ts` (pose definitions, `suggest`, `exactNames`, `exactDemo`, `search`, re-exporting kinematics symbols so all imports remain unchanged). Strictly acyclic DAG.

Verified: `tests/unit/agenda.test.ts` (`8/8` passed), `npm run check` clean (`prettier`, `oxlint` 0 warnings on 478 files, `tsc --noEmit`, `304 files, 0 structure problems`), `npm run build`, and `npm run check:bundle` (`771,925 / 772,000`; `276,768 / 277,000` gzip; first load `313,495 / 314,000`; gzip `102,908 / 103,000`; largest screen `37,467 / 45,000`).

Remaining: optional later split of `web/style.css` into shell/today files; parked NAS warning emails and Google Calendar.
