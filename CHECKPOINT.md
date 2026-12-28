# Deeksha handoff - daily use fixes on the NAS

Branch claude/peaceful-ride-mzj0vh. NAS runs image 60ec645 since 28 December 2026, f59b72c is kept for rollback. These fixes are not pushed or merged. Synthetic data only.

**Done 28 December 2026, approved by the owner:** F5 (restore), F9, F10, F11, F12, F13, F14, F15 (skip), F18, F24, F26, F27, F28, AQ-11, AQ-19, R2, R3, R6, R7, R11, R12, the three 02A animation findings and the sign-in page that scrolled on phones. Range a78be3e..HEAD. Each finding is in docs/AUDIT_STATUS.md, the owner's rules for F10 and F27 in docs/DECISIONS.md.

**Checks on Windows:** npm run check, build and check:bundle passed. 251 unit and integration, 2 skipped. 123 Edge: 119 in the full run, four after their expectations were adapted to the combined change. Schema, concurrency, session, isolation and household tests passed on PostgreSQL 17. Docker upgrade and rollback rehearsed. An independent review found seven issues, none critical. Five are fixed, two small ones are R15 and R16. Codex has not reviewed this, nor 5d5613b..404dacd, ENG-07 or FIX-02.

**Not checked:** the scroll was not reproduced in a test browser. Check it on an iPhone.

**Open:** R4, R5 (needs a contract change), R8 to R10, R13 to R16, AQ-22, dated goals, template switch. Later slices keep theirs.

**NAS, 28 December:** backup script and 03:30 cron job set up, hand run and separate restore passed. Memory and Immich ping fine.

**Next:** "Still blocking" in docs/PRIVATE_LAUNCH.md: first scheduled backup, Immich during a photo import, sign-in page and list on iPhone, second iPhone, mobile data, Mac certificate, owner's merge into main and push, retiring synthetic accounts. Then 05A from SCOPE.md §6 and docs/BUILD.md. Hold 04C, the rest of 05, 04 wording and other 02A changes.

The Cloudflare certificate rule is on again: a request without a certificate returned 403 on 28 December. Do not weaken it or add a public route. Keep addresses, keys and credentials out of Git. The NAS compose.yaml has local driver options and an override, never overwrite them blindly. App port loopback only, database isolated.

Preserve Ember, NAS limits and zero hosted UI allowance.
