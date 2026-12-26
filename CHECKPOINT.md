# Deeksha handoff - ENG-01 documented, 04B review pending

On claude/project-thread-yvguub. 04A and 06A approved. Preserve Ember, zero hosted UI allowance. Keep 04 wording deferred.

Next review 04B grocery sync 0ba4716..5fcb286 independently. Claude separated server snapshots from pending taps in web/household.ts and web/main.tsx. Check tests/main.ts and tests/household.ts. Hold A's successful response after persistence, let B uncheck, poll A, then release. Verify convergence without another write and preserve newer pending choices. Claude reported 64/64 including Edge. Pre-update pages need reload.

ENG-01 audit and standards ready for review. Changed docs/ARCHITECTURE.md, docs/ENGINEERING.md, docs/BUILD.md, AGENTS.md and both handoffs. Includes six engineering milestones before 04C and final system design and interview guide requirement. No code changes. TypeScript source audit, Windows build and standard tests 64/64 passed. Browser suite not rerun for documentation. NAS, production PostgreSQL, Safari and phones untested.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: review 04B and ENG-01 before ENG-02 Progress folder pilot. Hold 04C.
