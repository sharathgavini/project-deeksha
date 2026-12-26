# Deeksha handoff - functional slice 02B Weekly planning

02B review of 566a61d..9a0a457 needs one focused follow-up. Preserve Ember, zero hosted UI allowance. Review changes only in CHECKPOINT.md and CLAUDE.md.

Ran npm run checkpoint, git diff --check, npm run build, npm test and BROWSER_TEST=1 npm test (Windows Edge, 30/30 each). Reviewed Edge screenshots of held swaps and other drafts. Independent probes confirmed pair holds and equal-start clashes. Separate week drafts and ordinary goal/task matching pass. Read port 3011 synthetic sample via API. No demo writes. NAS, production PostgreSQL, Linux, Safari and real phones untested this pass. Reload loses unconfirmed weeks.

Next: hold 04. Add regression coverage and fix two related cases in web/week.ts:160–172 and attachments at 235. Existing slot IDs bypass checks. Reproduced in memory with the demo sample. Copy Dec 21–27 to Dec 28–Jan 3 with a pending Gym block at the target Monday slot.

1. Move that block to Jan 4 keeping its ID. Confirm includes a valid new plan for Jan 4 outside the visible preview.
2. Instead link the Dec 28 block to interview prep. Copy still attaches the source Gym plan despite the prep exclusion.

Keep occupied IDs reserved, preserve manual moves, and skip ineligible attachment targets both on initial copy and after refreshing a draft on conflict. Cover plans and topics. Rerun build and both test suites, then stop for review.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.
