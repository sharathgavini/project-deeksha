# Reuse useRowDrag across WorkoutFields and RoutineForm · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release was `18edcf2`.

Completed:
- **Shared `useRowDrag` hook** (`web/ui/useRowDrag.tsx`): made generic over container element (`<T extends HTMLElement = HTMLOListElement>`), with unmount `cancelAnimationFrame` and inline style cleanup.
- **WorkoutFields and RoutineForm** (`web/features/agenda/WorkoutFields.tsx`, `web/features/agenda/RoutineForm.tsx`, `web/features/agenda/workout.css`, `web/ui/records.css`): replaced `Up`/`Down` buttons with the shared 6-dot `GripIcon` drag handle (pointer drag + `ArrowUp`/`ArrowDown` keyboard reorder). Generalized `.dragHandle`, `.dragRow`, `.dragRowHead`, and `.dragging` styles in `web/ui/records.css`.
- **Tests and bundle limit** (`tests/e2e/workout.test.ts`, `scripts/bundle.ts`, `docs/DECISIONS.md`): updated workout reorder test to use `Reorder exercise 2` + `ArrowUp`. Raised `Everything, compressed` ceiling to `277,000`.

Verified locally: `npm run check` clean (`prettier`, `oxlint` 0 warnings on 477 files, `tsc --noEmit`, `303 files, 0 structure problems`), `npm run build`, `npm run check:bundle` (`769,084 / 770,000`; `276,134 / 277,000` gzip; first load `311,855 / 312,000`; gzip `102,584 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed).

Remaining: NAS deploy from release bundle; parked NAS warning emails and Google Calendar.
