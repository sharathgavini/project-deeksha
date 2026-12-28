# Deeksha handoff - private launch review HOLD

Branch claude/peaceful-ride-mzj0vh. Synthetic only. UX-1 to UX-7 and 05A approved on main. On 28 December 2026 Codex reviewed launch risks through 7545856, including ENG-07, FIX-02, later fixes, phone use and Create. This was a targeted review, not exhaustive certification. NAS application files and dependencies matched local 5901af2.

Next: fix account switching on paged reads and export, delayed saves losing drafts and the repeated Escape failure. Add regressions first. See docs/AUDIT_STATUS.md launch review for evidence and secondary findings. Resolve docs/PRIVATE_LAUNCH.md update instructions before any update. No deployment or account changes authorised by this review.

Docs changed: CHECKPOINT.md, CLAUDE.md and docs/AUDIT_STATUS.md. No app changes. npm run checkpoint and npm run verify on Windows. Checks, build, bundle passed. 265 passed, 2 skipped. Edge 134/135 twice, unsaved.test.ts:70 fails, file alone 5/5. Disposable PostgreSQL 17 integration 100 passed, 2 skipped. Linux shutdown test passed. Temporary synthetic probes reproduced mixed pages, lost drafts, missing undated rows and unnamed back button.

NAS read-only checks passed for storage, limits, certificate gate and archive readability. First scheduled 03:30 run unconfirmed. Complete A6, A8 and A9 including both phones and Immich import, then A10 with owner approval to retire the three test accounts. Keep the certificate gate on. Never overwrite NAS Compose.

Keep R4, R5, R8 to R10, R13 to R19, AQ-22, dated goals and template switch open. Defer collaboration, 04C and remaining 05. Owner questions remain about Learn calendar, missing topics, captions per platform and timing of account reset. scripts/fill.ts uses 40 agreed lessons. Preserve Ember, NAS limits and zero hosted UI allowance. Update both handoffs each iteration.
