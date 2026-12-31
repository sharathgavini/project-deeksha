# Full benches and machines for seated exercise animations · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release was `2aacf53` (repacked with fixed `image.sha256` format, SHA-256 `6f00ac16c02488135a196bef15171a405a653beb5789776e60c2902e3624024b`).

Updated all 6 seated exercise animations in `web/features/exercises/moves.ts`:
- **`hipAbduction` & `hipAdduction`**: replaced the single floating bar with a full seated machine frame (seat cushion, central pedestal to floor, floor base, backrest frame, side handles) and hands gripping the handles. Kept knees opening/closing above the floor (`hip: [16, 14.8]`, seat `15.6`).
- **`pecDeckFly` & `reversePecDeck`**: added full seat cushion, pedestal to floor, floor base, tall backrest / chest pad post, and overhead machine beam.
- **`wristCurl` & `reverseWristCurl`**: added bench legs reaching cleanly to the floor (`y = 24`).

Verified locally: `tests/unit/agenda.test.ts` (`8/8` passed, all movements distinct, complete, and above the floor), `npm run check` clean (`oxlint` 0 warnings on 477 files, `tsc --noEmit`, `303 files, 0 structure problems`), `npm run build`, `npm run check:bundle` (`771,925 / 772,000`; `276,745 / 277,000` gzip; first load `313,495 / 314,000`; gzip `102,896 / 103,000`), and real screenshot inspected (`shot-seated-machines-375.png`).

Remaining: push and rebuild NAS release bundle when approved; parked NAS warning emails and Google Calendar.
