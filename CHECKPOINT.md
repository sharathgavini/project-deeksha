# Deeksha handoff - functional slice 02B Weekly planning

Codex review of ed90922..9fb06c1 found one remaining 02B regression. Hold 04. Preserve Ember, zero hosted UI allowance. Review changed only CHECKPOINT.md and CLAUDE.md.

Verified copied routines and topics exclude moved-out blocks and interview prep on initial copy and after conflict. Moved-in blocks now copy without duplication.

Open: Move default Study and Revision from Dec 14 into Dec 22, 2026 without changing durations. Copy Dec 21 week to Dec 28 week with Dec 29 set to Minimum. Preview keeps 90/15 instead of 20/5. Recovery leaves study mandatory. Minimum to Normal retains 20/5. In web/week.ts fit reads the original date plus slot from the new copy ID, so web/plan.ts adjust misses slots 3 and 6.

Next: add failing tests in tests/week.ts, preserve automatic mode adjustment across moved-in copies and re-copies while respecting manual durations. Run build and both suites. Stop for review before 04.

Windows review passed npm run build, npm test and Edge BROWSER_TEST=1 npm test (32/32 each suite). Checked port 3012 synthetic data via API and simulated conflicts in memory. Separate local mode probes reproduced the regression. NAS, production PostgreSQL, Safari and real phones untested.

Risks: reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.
