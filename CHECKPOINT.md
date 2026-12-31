# Fix light mode, pin auto-zoom, NextAction alignment, and Today day bar · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release was `4f76b56`.

Fixed all 4 owner-reported Today issues:
- **Light mode broken** (`web/ui/tokens.css`, `web/index.html`): `index.html` hardcoded `body { background: #08090a; color: #f5f5f7; }` while `tokens.css` only styled `:root`, leaving the whole `body` black in light mode. Now `body` inherits `var(--paper)`/`var(--ink)` and `index.html` only sets dark background on `html` before CSS loads.
- **iOS Safari zoom on pin note** (`web/style.css`): raised `.pinNote input` from `14px` to `16px`.
- **`Your agenda` right-aligned** (`web/style.css`): changed `.next > div:last-child` to `.next > div:not(.summary)` so `.summary` stays left-aligned when there is no upcoming entry.
- **Today day controls redesign** (`web/app/WorkspaceHeader.tsx`, `web/style.css`, `web/ui/phone.css`): replaced the floating calendar icon + huge `Day type` label with a compact `< Today >` pill (`< 19 Mar >` on other days + `Back to today` link), compact day-type select (`sr-only` label), and borderless search icon.

Raised `scripts/bundle.ts` (`docs/DECISIONS.md`) `Everything` to `772,000` and `Loaded first` to `314,000`; compressed limits unchanged.

Verified locally: `npm run check` clean (`oxlint` 0 warnings on 477 files, `tsc --noEmit`, `303 files, 0 structure problems`), `npm run build`, `npm run check:bundle` (`771,182 / 772,000`; `276,642 / 277,000` gzip; first load `313,495 / 314,000`; gzip `102,888 / 103,000`; largest screen `37,467 / 45,000`), `dailyUse`/`week`/`planner` e2e (`11/11` passed), and real dark + light mode screenshots inspected.

Remaining: push and rebuild NAS release bundle when approved; parked NAS warning emails and Google Calendar.
