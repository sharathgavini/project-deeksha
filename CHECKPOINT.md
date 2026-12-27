# Deeksha handoff - ENG-07 waiting for review

Branch claude/project-thread-yvguub. 04A, 04B, 06A, ENG-01 and ENG-02 approved. Preserve Ember and NAS limits. Zero hosted UI allowance. Keep 04 wording deferred.

ENG-02A through ENG-06 approved. Learn pack separate review pending.

FIX-01 approved at 0962188. Exercise history groups by block and log date. Goals and rehab can count a multi-day block once. Keep that visible for policy review.

ENG-07 built (F20, AQ-01, AQ-10), review 0962188..HEAD. The page starts with eight weeks and what is in use. Older rows, figures and the export are asked for. Rules are in docs/ARCHITECTURE.md, reasons in docs/DECISIONS.md, measurements and the case study in docs/SYSTEM_DESIGN.md. Only indexes were added to the schema. Reload pages that were open during the update.

Watch in review: topics all come at the start and grow. The compressed bundle is close to its limit.

Known 02B limitation, do not fix unasked: changing the day mode after confirmation leaves moved-in copies at their saved durations. Set the destination mode before copying. Reload loses unconfirmed weeks. Changes elsewhere show only on conflict or reload. Swaps exchange start times only. Unused uploads consume quota.

Pending 02A change, superseding the upload and search findings. Use YouTube only for Gym and Rehab videos. One tap searches by exercise name or opens an optional saved video link. YouTube opens without a prompt. No exercise video uploads, downloads or NAS video storage. Restore explicit confirmation for suggested built-in animations via Use animation. Save and Enter in a text field must not assign suggestions. Allow saving without animation. Retain optional built-in icons, written cues, existing data and recipe media. Current app still has uploads. Implement separately when requested.

Browser tests run with npm run test:e2e. BROWSER_TEST is gone.

Run npm ci once, since oxlint is new. Not tested: NAS, Docker, PostgreSQL 17, Safari, real phones.

Next: Codex reviews ENG-07. Measure on the NAS before real history import. Hold F10, 04C and other findings.
