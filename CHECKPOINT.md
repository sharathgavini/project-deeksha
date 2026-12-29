# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Latest pushed release:** `53a0d26` on `origin/claude/peaceful-ride-mzj0vh` (`D:\deeksha-release\53a0d26` built).

**What shipped today:**
- Built-in OAuth 2.1 for `/mcp` (no external provider): discovery, dynamic client registration, PKCE `S256`, 15-minute access tokens, rotating refresh tokens with reuse detection, revocation, global + socket rate limits (no spoofable headers), official ChatGPT/Claude callbacks only, cross-site `SameSite=Strict` **Continue** flow, `Referrer-Policy: same-origin` on consent page, `GET /mcp` returning `405`, and styled dark Ember consent screen.
- Mobile **More > Access** polish: stacked vertical plan review cards, plain-word gym/meal/ride formatting, single-day titles (`Wed 30 Dec`) with **Approve plan** / **Reject** (or **Undo plan**), aligned `PLANS` / `Refresh` header, two-column **Connected apps** / **Active access** rows, collapsible **Create manual access key** card with clean 2-column checkboxes, and full-width **Sign out on all devices** button.
- Shared household activities (`kind = 'event'` in `shared_records`): **Share with partner** toggle on entries, partner events merged into **Today** and **Planner** (logs stay private), and MCP draft auto-share for `shared: true`, `meal`, and `"gym with wife"`.
- `ScreenBoundary` showing **Reload needed** instead of blank screen on stale chunks after deploys.
- Lightweight fluid UI pass: 2 px top saving bar, `<Skeleton />` shimmer placeholders, GPU-only tab/drawer transitions, `:active` tap feedback, drawer overscroll containment, `content-visibility: auto`, and `prefers-reduced-motion`.
- Instant zero-JS Ember-matched splash screen in `web/index.html` and `web/app/App.tsx`.
- Garmin Recovery view trimmed to 6 metrics: Sleep, Sleep score, Overnight HRV, Resting HR, Average stress, Training readiness. Verified `garmin-mcp` now reports `training_readiness` (`number`) and `fill` pulls it into Deeksha.

**Tomorrow's todo (owner):**
1. Full code review (`c2204fe` to `53a0d26`).
2. Plan full repo restructuring following senior engineering practices (agree on layout before moving files).
3. Parked: NAS warning emails and Google Calendar.

**Still open:** confirm Garmin cron schedule and remaining historical `training_readiness` fills, two-account browser test for shared activities, real encrypted photo restore with owner-held key, and deferred `docs/AUDIT_STATUS.md` items.
