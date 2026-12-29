# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Access header, plan review & footer (committed locally, not pushed/deployed):**
- Aligned `Refresh` on a clean `.access-bar` row in `web/app/Access.tsx` and `web/app/access.css` (`PLANS` label on the left, compact bordered `Refresh` button on the right).
- Polished the Access footer: collapsible **Create manual access key** section with 2-per-row tappable permission pills, two-column `.access-row` layout for Connected apps and Active access with right-aligned **Disconnect** / **Revoke** buttons, empty state text (`No active keys.`), full-width `<hr />`, and full-width **Sign out on all devices** button.
- Scoped global `article` flex rule in `web/style.css` to `article:not(.proposal)` so existing agenda/list rows stay unchanged.
- Stacked `.proposal` cards vertically in `web/app/access.css` with time/title/meta rows and side-by-side full-width buttons (44 to 60 px height, no wrapping/overflow).
- Rewrote `web/app/WeekReviews.tsx` to format gym (`3 x 10 at 40 kg`), meal (`Lunch · 1 portion`), ride, rehab, study, create, life and interview blocks in plain words, hiding blank values while never hiding saved ones. Single-day drafts show the day title (`Wed 30 Dec`) and **Approve plan** / **Reject** (or **Undo plan**).
- Styled the OAuth consent, Continue and Sign-in pages in `src/oauth.ts` in Deeksha's dark Ember theme (`style-src 'unsafe-inline'`, `frame-ancestors 'none'` kept).

**Verified locally:** `npm run check`, `npm run build`, and 6 targeted 375 px browser tests (`weekReviews`, `oauth`, `access`) passed with zero sideways scroll and all proposal/consent buttons 44 to 60 px tall. Screenshots saved with synthetic data.

**Previous pushed commit:** `b06d310` on `origin/claude/peaceful-ride-mzj0vh` (`D:\deeksha-release\b06d310` built, not installed).

**Next:** Owner reviews the 375 px screenshots, then approves push and new NAS release bundle.
