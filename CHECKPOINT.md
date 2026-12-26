# Deeksha handoff - ENG-02 Progress pilot next

04A, 04B and 06A approved. ENG-01 complete on claude/project-thread-yvguub. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

Reviewed 04B 0ba4716..5fcb286. At 051cad9 Windows build, standard and Edge suites passed 64/64 each. Replayed delayed successful /tick reply after partner change and poll in two synthetic Edge accounts. Both screens converged with storage without another write. NAS, production PostgreSQL, Linux, Safari and physical phones untested this pass.

Docs only: docs/FUNCTIONAL_AUDIT.md, docs/ARCHITECTURE.md, docs/BUILD.md, docs/ENGINEERING.md, CHECKPOINT.md and CLAUDE.md. Functional gaps including historical exercise date changes, hidden undated tasks and missing task removal are separate decisions. No behavior changes in ENG-02.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Next: ENG-02 Progress folder move only per docs/BUILD.md. Stop for Codex review before any other feature, ENG-03 or 04C.
