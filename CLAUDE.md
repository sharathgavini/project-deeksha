# Deeksha

@AGENTS.md

Handoff: OPS-01 backup rotation built locally, FIX-05 91574f2 runs on synthetic NAS. Next verify first scheduled backup, then install scripts/backup.sh per CHECKPOINT.md and docs/PRIVATE_LAUNCH.md D1, then devices and Immich import. Keep certificates on. Stop before real-data cutover.

Run `npm run checkpoint` once to read CHECKPOINT.md. Check `git status --short`.
Follow the next action and the matching row in docs/BUILD.md, including
lettered slices. Read only its scope sections and relevant files.

Preserve NAS limits and approved Ember patterns in docs/DESIGN.md.
Verify and commit one slice per AGENTS.md. For UI changes, open the
local demo with synthetic records for review. Report checks, gaps and commit.
