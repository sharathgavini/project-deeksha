# GLASS-1 · See-through cards over a sunset · 1 January 2027

Branch `claude/elegant-cori-n4ve1x`, from `main` at `9f6ffd3`. REHAB-2 is merged there as pull request 2. Scope: "GLASS-1" in SCOPE.md.

**Built, not reviewed by the owner.** Not on the NAS, no pull request.

Changed: the scene (`scripts/scene.py`, `web/scene`), cards and colours (`web/ui/glass.css`, `web/ui/tokens.css`), the dock (`web/app/Shell.tsx`), the day line (`web/features/agenda`), the cards of Today (`web/features/progress/Glance.tsx`), sign-in and splash. The server now serves `.webp` assets. No change to records, the database or dependencies. Reasons are in docs/DECISIONS.md, patterns in docs/DESIGN.md.

**Checks.** `npm run check`, build and bundle limits (raised by 2% to 2.5%) pass. All unit and server tests pass. Browser tests: 194 of 201 in the last full run, then the layout, phone and Today files again after a last style fix.

Text contrast was measured on the main screens in both themes and meets AA.

**Old failures, not from this slice.** These five also fail on `main` in the cloud container: both cross-site OAuth tests, "a removed block can be undone", "the calendar works on a computer", "the tools of Planner share one line". Three more fail now and then: "a recipe is scaled" and "a capture survives a conflict", both seen on `main` too, and "what is saved or fails is told", seen once here and passing alone. The 44px arrows of Today are fixed here.

**Risks.** Not seen on a real phone. Blur can make scrolling slow on an old one. Without transparency the cards are solid. REHAB-2 was never checked on an iPhone.

**GLASS-2 is built:** eight scenes, one for each screen or one for all in More (`web/ui/scene.ts`). Browser tests 197 of 203, the six being five old failures and one that passes alone. Text contrast measured on every scene.

**In progress: CALM-1**, a calmer block and editor (scope "CALM-1").

Next: the owner looks at it on a phone and a computer, then decides on a pull request and the NAS.
