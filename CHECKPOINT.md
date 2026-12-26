# Deeksha handoff - functional slice 04 Training and rehab

Codex approved 04 after reviewing 4fe4769..0649d4e on claude/project-thread-yvguub. All three findings resolved. Review changed only CHECKPOINT.md and CLAUDE.md. Preserve Ember, zero hosted UI allowance.

Verified goal start dates, Partial labels and date-sensitive comparisons in web/training.ts, web/Health.tsx, web/BlockDetails.tsx and web/TrainingForms.tsx. Once a goal starts, current FTP counts even if measured earlier. Nonblocking wording in Health goals: "1 rides a week" should be singular.

Windows build passed. Standard and Edge browser tests each passed 44/44, including tests/training.ts and tests/main.ts. Edge port 3014 checked future goals, FTP, partial rehab summary, list and history with transient synthetic data. Backdated Bench press comparisons and fill availability updated while typed load stayed. No demo records saved.

NAS, production PostgreSQL, Safari and real phones untested. Silent rest timer stops on close. Manual ride and sleep input.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Deferred 02A findings (ae88d5e). Add regression tests and fix only when the user requests:

1. Planner > Routines > New item. Typing a name and pressing Enter saves the suggested demonstration without explicit confirmation. Require acceptance in web/Routines.tsx and web/ui/Records.tsx.
2. web/ui/Demonstration.tsx: Save stays available during an upload, so a slow response can leave an old demo attached. Block submission and stale updates. Test delayed success and failure.
3. DemoLink searches YouTube with the entire title and shows no destination on touch. Keep playback local, with external search behind a labelled opt-in.

Next: 04A Recipes and nutrition (scope 5) approved to start on user direction. No implementation started.
