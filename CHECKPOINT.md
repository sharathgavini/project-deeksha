# Extract useRowDrag hook and workoutSummary helper · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release is `18edcf2`.

Reviewed `18edcf2` and restructured `web/features/agenda/BlockPlan.tsx`:
- **Fixed unmount drag cleanup** (`web/ui/useRowDrag.tsx`): extracted reusable 60fps pointer-events `rAF` drag-and-drop hook plus `GripIcon` SVG with `cancelAnimationFrame` and inline style cleanup on unmount. Uses explicit `KeyboardEvent`/`PointerEvent` type imports.
- **Extracted summary formatter** (`web/features/agenda/workoutSummary.ts`): moved `summaryLine` out of `BlockPlan.tsx`.
- **Slimmed `BlockPlan.tsx`** (`web/features/agenda/BlockPlan.tsx`): reduced to a focused component (~167 lines) composing `useRowDrag`, `GripIcon`, and `summaryLine`.

Verified locally: `npm run check` clean (`prettier` clean, `oxlint` 0 warnings on 477 files, `tsc --noEmit` clean, `303 files, 0 structure problems`), `npm run build`, `npm run check:bundle` (`768,636 / 770,000`; `275,852 / 276,000` gzip; first load `311,855 / 312,000`; gzip `102,596 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed).

Remaining: push and NAS deploy when requested; optional reuse of `useRowDrag` in `WorkoutFields`/`RoutineForm`; parked NAS warning emails and Google Calendar.
