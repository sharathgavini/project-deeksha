# Deeksha handoff - functional slice 02B Weekly planning

Second 02B follow-up complete, awaiting Codex review of ed90922..HEAD. Preserve Ember, zero hosted UI allowance.

Fixed in web/week.ts, with regression tests in tests/week.ts that failed first. Plans and topics are both covered.

1. A copied routine or topic attaches only to a block inside the week being planned. A block moved to another week gets nothing.
2. Interview preparation never takes one, also when its slot ID matches.
3. The same check (`takes`) runs on the initial copy and again in `attachments`, so a draft refreshed after a conflict drops targets that no longer fit. Occupied IDs stay reserved, so no block is added twice and manual moves stay.
4. Found nearby: a block moved into the source week claimed a slot of its old week and was not copied. It now gets its own ID.

Build, standard and browser tests passed on Linux Chromium, 32 of 32. Both runs, standard and browser, passed 32 of 32 on Windows Edge.

Not tested: NAS, production PostgreSQL, Safari, real phones.

Risks: reload loses unconfirmed weeks. Changes elsewhere show only when a save conflicts or the page loads. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: stop for Codex review. After user approval start 04 (scope 5).
