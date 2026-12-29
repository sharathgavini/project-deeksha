# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Screen reload boundary (committed locally, not pushed/deployed):**
- Added `web/ui/ScreenBoundary.tsx` wrapping `<Workspace>` in `web/app/App.tsx` so stale lazy-loaded chunk 404s after a NAS update show **Reload needed** with a **Reload** button instead of a blank screen. Verified with `npm run check`, `npm run build`, and `tests/e2e/screenBoundary.test.ts` (1 passed).

**Shared household activities (pushed as `bcccd8f`):**
- Added `event` kind to `src/contracts/household.ts` and `src/household.ts` (`shared_records`, indexed by `day`). No schema migration needed.
- Added optional `shared?: boolean` on `Item` (`src/contracts/plan.ts`) and **Share with partner** checkbox in `web/features/planner/EntryEditor.tsx` (forwarded by `BlockEditor.tsx`, styled in `editor.css`).
- Synced shared entries and partner events into **Today** and **Planner** in `web/app/Workspace.tsx` using existing `track.share` / `saving.home`. Private workout logs and completion status stay private.
- Added optional `shared?: boolean` and `isSharedBlock` helper in `src/weekly/blocks.ts`: `"gym with wife"` and `meal` blocks are always shared, plus any block marked `shared: true`. `src/weekly/store.ts` publishes them to `shared_records` on draft approval and archives them on undo. `web/app/WeekReviews.tsx` shows `"Shared with partner"` in the preview.

**Verified locally:** `npm run check`, `npm run build`, and `sharedEvents`, `household`, `weeklyMcp` integration tests (4 passed).

**Previous pushed commit:** `6a0f377` on `origin/claude/peaceful-ride-mzj0vh` (`D:\deeksha-release\6a0f377` built).

**Next:** Owner approves push and new NAS release bundle.
