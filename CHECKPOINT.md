# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Instant splash screen & fluid UI (committed locally, not pushed/deployed):**
- Upgraded the zero-JS instant splash screen in `web/index.html` and `web/app/App.tsx` with a warm amber radial glow, sunrise emblem, breathing halo, refined `DEEKSHA` / `Personal planner` typography, and sweeping progress line (still zero JS, instant on byte 1, inside bundle budgets).

**Lightweight fluid UI pass (pushed as `42036da`):**
- Added GPU-only 2px top saving bar (`body[data-saving]::before`), shimmer `<Skeleton />` component (`web/ui/Skeleton.tsx`) replacing plain `Loading…` text in `Workspace.tsx`, `Recovery.tsx`, and `Access.tsx`.
- Added smooth GPU-composited (`transform`/`opacity`) fade-lift transitions for screen switches and slide/fade transitions for drawers (`web/ui/drawer.css`), plus drawer `overscroll-behavior: contain` and `-webkit-overflow-scrolling: touch`.
- Added immediate `:active` `transform: scale(0.97)` tap feedback on the tapped control only.
- Added `content-visibility: auto; contain-intrinsic-size: auto 72px;` on `.proposal-block` and `.recoveryDay dl > div` so scrolling stays smooth as data grows. All animations honor `prefers-reduced-motion`.
- Updated `scripts/bundle.ts` and documented measured sizes in `docs/DECISIONS.md` (zero new client dependencies): 720,067 / 725,000 bytes (257,824 / 260,000 gzip), first load 305,709 / 308,000 (100,745 / 102,000 gzip).

**Verified locally:** `npm run check`, `npm run build`, `npm run check:bundle`, and 16 targeted browser tests (`access`, `weekReviews`, `garmin`, `screenBoundary`, `phoneUse`, `unsaved`) passed.

**Previous pushed commit:** `4107590` on `origin/claude/peaceful-ride-mzj0vh` (`D:\deeksha-release\4107590` built).

**Next:** Owner approves push and new NAS release bundle.
