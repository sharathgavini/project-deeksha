# Deeksha

@AGENTS.md

Handoff: Meals (04D) is built, tested and reviewed, not pushed or deployed. The image with the plain photo icon is built. Next is the owner's review, per CHECKPOINT.md. Before deploying, install the new backup script and certificate (docs/PRIVATE_LAUNCH.md, Part B and D5). On the NAS, OPS-01 775ce98 and FIX-05 91574f2 run with synthetic data. Verify the first scheduled backup on 29 December and TrueNAS mail setup per docs/PRIVATE_LAUNCH.md D1, then devices and Immich import. Keep certificates on. Stop before real-data cutover.

Run `npm run checkpoint` once to read CHECKPOINT.md. Check `git status --short`.
Follow the next action and the matching row in docs/BUILD.md, including
lettered slices. Read only its scope sections and relevant files.

Preserve NAS limits and approved Ember patterns in docs/DESIGN.md.
Verify and commit one slice per AGENTS.md. For UI changes, open the
local demo with synthetic records for review. Report checks, gaps and commit.
