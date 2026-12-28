# Deeksha handoff - daily use fixes on the NAS

Branch claude/peaceful-ride-mzj0vh. Pushed and merged into main up to 1bd3e4a on 28 December 2026, whose image was copied to the NAS. The phone layout pass after it is local and needs a new image. Synthetic data only.

**Done 28 December 2026, approved by the owner:** F5 (restore), F9, F10, F11, F12, F13, F14, F15 (skip), F18, F24, F26, F27, F28, AQ-11, AQ-19, R2, R3, R6, R7, R11, R12, the three 02A animation findings and the sign-in page that scrolled on phones. Range a78be3e..HEAD. Each finding is in docs/AUDIT_STATUS.md, the owner's rules for F10 and F27 in docs/DECISIONS.md.

**Checks on Windows:** npm run check, build and check:bundle passed. 251 unit and integration, 2 skipped. PostgreSQL 17 and Docker rollback passed. Two independent Claude reviews, at the owner's request in place of Codex. The second found one medium bug, fixed in 5a5dc1b (unit tests and two Edge files rerun). Codex has not reviewed this, 5d5613b..404dacd, ENG-07 or FIX-02.

**Phone layout, 28 December:** one height, border and edge for fields, toolbars and buttons, in web/ui/phone.css and web/style.css. About 200 screens swept, no overlap left. tests/e2e/phoneForms.test.ts keeps it. The owner confirmed the sign-in scroll fix. Check the date and time fields on the iPhone.

**Unsteady when all Edge files run together, before this change too:** the first tests of unsaved and history. Both pass alone.

**Open:** R4, R5 (needs a contract change), R8 to R10, R13 to R19, AQ-22, dated goals, template switch.

**Next:** "Still blocking" in docs/PRIVATE_LAUNCH.md: first scheduled backup, Immich during a photo import, iPhone list, second iPhone, mobile data, Mac certificate, retiring synthetic accounts. Then 05A from SCOPE.md §6 and docs/BUILD.md. Hold 04C and the rest of 05.

The Cloudflare certificate rule is on again: a request without a certificate returned 403 on 28 December. Do not weaken it or add a public route. Keep addresses, keys and credentials out of Git. The NAS compose.yaml has local driver options and an override, never overwrite them blindly. App port loopback only, database isolated.

Preserve Ember, NAS limits and zero hosted UI allowance.
