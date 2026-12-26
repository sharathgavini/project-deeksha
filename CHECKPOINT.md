# Deeksha handoff - 04B one follow-up required

Reviewed b551f74..9f2595e on claude/project-thread-yvguub. 04A and 06A approved. Preserve Ember, zero hosted UI allowance. Keep 04 wording deferred.

Original meal conflict, rapid out-of-order taps and moved meal date cases pass. One remaining grocery sync failure reproduced twice in separate synthetic Edge sessions.

Regression first in tests/main.ts. A checks Milk. Let /tick reach the server via route.fetch(), hold only its successful response. B loads the checked line, unchecks and saves. Wait for A's /home poll to receive B's newer unchecked value. Release A's earlier response. Without another write, A stays checked even after the next poll returns same, while B and storage are unchecked. An unrelated tick masks this.

web/main.tsx ticked() overlays pending taps on the newer snapshot and retains its ticks counter. settle() clears waiting without restoring the newer value. Reconcile confirmed state while preserving newer pending taps. Verify convergence without reload or another tap. Keep server ordering.

Changed only CHECKPOINT.md and CLAUDE.md. Windows build and all 63 tests passed standard and Edge. Checked both demo accounts. Reload pre-update pages before ticking. Linux, NAS, production PostgreSQL, Safari and phones untested this pass.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: fix delayed grocery responses only. Stop for Codex review. Hold engineering work and 04C.
