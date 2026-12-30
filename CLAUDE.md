# Deeksha

@AGENTS.md

Handoff: all 16 audit fixes reviewed and e2e verified locally (not pushed/deployed; 378/378 unit/integration at a31d60e; 191/193 full e2e + 2/2 rerun passed; historyLoader cache bug fixed). Previous pushed build 53a0d26. New here? Read docs/HANDOFF.md, then CHECKPOINT.md.

Run `npm run checkpoint` once to read CHECKPOINT.md. Check `git status --short`.
Follow the next action and the matching row in docs/BUILD.md, including
lettered slices. Read only its scope sections and relevant files.

Preserve NAS limits and approved Ember patterns in docs/DESIGN.md.
Verify and commit one slice per AGENTS.md. For UI changes, open the
local demo with synthetic records for review. Report checks, gaps and commit.
